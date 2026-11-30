//! AGMARKNET scraper fallback (no fabricated prices; no CAPTCHA bypass).
//!
//! Preferred source remains data.gov.in / AGMARKNET API key. This module is a
//! lightweight, dependency-free fallback for permitted pages that already expose
//! an HTML `<table>`. Raw `https://agmarknet.gov.in/home` is a JS app and may
//! require CAPTCHA; if no table can be parsed we return an empty list and the
//! caller emits honest NOT_CONFIGURED/PROVIDER_ERROR. We never log provider
//! bodies containing secrets and never persist credentials.
//!
//! robots.txt checked: User-agent:* Allow:/; /home is allowed; admin/auth paths
//! are disallowed and are NOT fetched. No scraping against explicit restrictions.

use serde_json::Value;

use crate::error::AppError;

pub const AGMARKNET_HOME_DEFAULT: &str = "https://agmarknet.gov.in/home";
pub const AGMARKNET_ATTRIBUTION: &str =
    "AGMARKNET, Ministry of Agriculture & Farmers Welfare (scraped permitted public table; verify official record date)";

/// Fetch a permitted URL and scrape the first HTML table into normalized rows.
/// `robots.txt` allows `/home`; callers must not point this at disallowed paths.
pub async fn scrape_agmarknet_table(client: &reqwest::Client, url: &str) -> Result<Vec<Value>, AppError> {
    let response = client
        .get(url)
        .header("Accept", "text/html,application/xhtml+xml")
        .send()
        .await
        .map_err(|e| AppError::BadGateway(format!("scraper request failed: {e}")))?;
    let status = response.status();
    let body = response
        .text()
        .await
        .map_err(|e| AppError::BadGateway(format!("scraper read failed: {e}")))?;
    if !status.is_success() {
        return Err(AppError::BadGateway(format!("scraper returned {status}")));
    }
    if body.contains("TOKEN_OR_CAPTCHA_REQUIRED") || body.to_ascii_lowercase().contains("captcha key and captcha value are required") {
        return Err(AppError::NotConfigured(
            "AGMARKNET report requires CAPTCHA; not bypassing; use MANDI_API_KEY/data.gov.in or rendered permitted table".into(),
        ));
    }
    Ok(scrape_mandi_table_html(&body))
}

/// Parse the first `<table>` in `html` into AGMARKNET-normalized records.
/// No field is invented; missing cells become null. Real strings/numbers only.
pub fn scrape_mandi_table_html(html: &str) -> Vec<Value> {
    let table = extract_first_table(html);
    let rows = parse_rows(&table);
    if rows.len() < 2 {
        return Vec::new();
    }

    let headers: Vec<String> = rows[0].iter().map(|h| header_key(h)).collect();
    if headers.iter().all(|h| h.is_empty()) {
        return Vec::new();
    }

    let mut out = Vec::new();
    for cells in rows.iter().skip(1) {
        // Ignore repeated header rows and empty rows.
        if cells.iter().all(|c| c.trim().is_empty()) {
            continue;
        }
        if cells.len() == headers.len() && cells.iter().zip(headers.iter()).all(|(c, h)| header_key(c) == *h || h.is_empty()) {
            continue;
        }

        let mut obj = serde_json::Map::new();
        for (i, cell) in cells.iter().enumerate() {
            let key = headers.get(i).cloned().unwrap_or_else(|| format!("col{i}"));
            if key.is_empty() {
                continue;
            }
            obj.insert(key, parse_cell(cell));
        }
        // Skip rows that have no commodity/market/state and no price.
        let has_signal = ["commodity", "market", "state", "district", "modal_price", "min_price", "max_price"]
            .iter()
            .any(|k| obj.get(*k).map(|v| !v.is_null() && v.as_str() != Some("")).unwrap_or(false));
        if !has_signal {
            continue;
        }
        out.push(Value::Object(obj));
    }
    out
}

fn extract_first_table(html: &str) -> String {
    let lower = html.to_ascii_lowercase();
    let Some(start) = lower.find("<table") else { return String::new() };
    let content_start = match html[start..].find('>') {
        Some(i) => start + i + 1,
        None => return String::new(),
    };
    let rest = &html[content_start..];
    let rest_lower = rest.to_ascii_lowercase();
    match rest_lower.find("</table>") {
        Some(end) => rest[..end].to_string(),
        None => rest.to_string(),
    }
}

fn parse_rows(table: &str) -> Vec<Vec<String>> {
    let mut rows = Vec::new();
    let mut rest = table;
    loop {
        let lower = rest.to_ascii_lowercase();
        let Some(tr_start) = lower.find("<tr") else { break };
        let content_start = match rest[tr_start..].find('>') {
            Some(i) => tr_start + i + 1,
            None => break,
        };
        let after = &rest[content_start..];
        let after_lower = after.to_ascii_lowercase();
        let (row_html, next_rest) = match after_lower.find("</tr>") {
            Some(end) => (&after[..end], &after[end + "</tr>".len()..]),
            None => (after, ""),
        };
        let cells = parse_cells(row_html);
        if !cells.is_empty() {
            rows.push(cells);
        }
        if next_rest.is_empty() || next_rest.len() == rest.len() {
            break;
        }
        rest = next_rest;
    }
    rows
}

fn parse_cells(row_html: &str) -> Vec<String> {
    let mut cells = Vec::new();
    let mut rest = row_html;
    loop {
        let lower = rest.to_ascii_lowercase();
        let td = lower.find("<td");
        let th = lower.find("<th");
        let (start, closing) = match (td, th) {
            (Some(a), Some(b)) if b < a => (b, "</th>"),
            (Some(a), Some(_)) => (a, "</td>"),
            (Some(a), None) => (a, "</td>"),
            (None, Some(b)) => (b, "</th>"),
            (None, None) => break,
        };
        let content_start = match rest[start..].find('>') {
            Some(i) => start + i + 1,
            None => break,
        };
        let after = &rest[content_start..];
        let after_lower = after.to_ascii_lowercase();
        match after_lower.find(closing) {
            Some(end) => {
                cells.push(clean_cell(&after[..end]));
                rest = &after[end + closing.len()..];
            }
            None => {
                cells.push(clean_cell(after));
                break;
            }
        }
    }
    cells
}

fn clean_cell(s: &str) -> String {
    let no_tags = strip_tags(s);
    decode_entities(&no_tags).split_whitespace().collect::<Vec<_>>().join(" ")
}

fn strip_tags(s: &str) -> String {
    let mut out = String::with_capacity(s.len());
    let mut in_tag = false;
    for c in s.chars() {
        match c {
            '<' => in_tag = true,
            '>' => in_tag = false,
            _ if !in_tag => out.push(c),
            _ => {}
        }
    }
    out
}

fn decode_entities(s: &str) -> String {
    let mut out = s
        .replace("&nbsp;", " ")
        .replace("&amp;", "&")
        .replace("&lt;", "<")
        .replace("&gt;", ">")
        .replace("&quot;", "\"")
        .replace("&#39;", "'")
        .replace("&apos;", "'");
    // Numeric entities (basic; not a full HTML5 entity table).
    let mut result = String::with_capacity(out.len());
    let mut chars = out.chars().peekable();
    while let Some(c) = chars.next() {
        if c == '&' && chars.peek() == Some(&'#') {
            let mut digits = String::new();
            let mut hex = false;
            let mut tmp = chars.clone();
            tmp.next(); // '#'
            if tmp.peek() == Some(&'x') || tmp.peek() == Some(&'X') {
                hex = true;
                tmp.next();
            }
            for d in tmp.clone() {
                if d == ';' {
                    break;
                }
                if d.is_ascii_hexdigit() || (!hex && d.is_ascii_digit()) {
                    digits.push(d);
                } else {
                    break;
                }
            }
            if !digits.is_empty() {
                let code = if hex {
                    u32::from_str_radix(&digits, 16).ok()
                } else {
                    digits.parse::<u32>().ok()
                };
                if let Some(ch) = code.and_then(char::from_u32) {
                    result.push(ch);
                    // Consume through ';'
                    for _ in 0..(digits.len() + if hex { 3 } else { 2 }) {
                        let _ = chars.next();
                    }
                    if chars.peek() == Some(&';') {
                        let _ = chars.next();
                    }
                    continue;
                }
            }
        }
        result.push(c);
    }
    out = result;
    out
}

fn header_key(h: &str) -> String {
    let h = clean_cell(h).to_ascii_lowercase();
    let h = h.replace('\u{00a0}', " ");
    let compact: String = h.chars().filter(|c| c.is_ascii_alphanumeric() || *c == '_').collect();
    match compact.as_str() {
        "state" | "stateut" => "state".into(),
        "district" => "district".into(),
        "market" | "mandi" => "market".into(),
        "commodity" | "commodityname" => "commodity".into(),
        "variety" => "variety".into(),
        "grade" => "grade".into(),
        "arrival_date" | "arrivaldate" | "date" => "arrival_date".into(),
        "minprice" | "min_price" | "minpricersquintal" | "min_price_inr" | "minx0020price" => "min_price".into(),
        "maxprice" | "max_price" | "maxpricersquintal" | "max_price_inr" | "maxx0020price" => "max_price".into(),
        "modalprice" | "modal_price" | "modalpricersquintal" | "modal_price_inr" | "modalx0020price" => "modal_price".into(),
        "arrival" | "arrivalmetrictonnes" | "arrivalmt" | "arrival_qty" => "arrival_qty".into(),
        _ => compact,
    }
}

fn parse_cell(s: &str) -> Value {
    let t = s.trim();
    if t.is_empty() || t == "-" || t == "—" || t == "–" {
        return Value::Null;
    }
    // Parse real numeric cells only (allow Indian commas); keep raw otherwise.
    let numeric = t.replace(',', "");
    if let Ok(n) = numeric.parse::<f64>() {
        if n.is_finite() {
            return serde_json::json!(n);
        }
    }
    Value::String(t.to_string())
}
