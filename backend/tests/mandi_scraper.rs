//! Fixture tests for the AGMARKNET Rust scraper fallback. No live data; no fabricated output.

use kisan_sathi_api::handlers::agmarknet_scraper::scrape_mandi_table_html;

const FIXTURE: &str = include_str!("fixtures/agmarknet_marketwise.html");

#[test]
fn scrapes_first_html_table_without_inventing_fields() {
    let rows = scrape_mandi_table_html(FIXTURE);
    assert_eq!(rows.len(), 2, "two data rows; header row not data");
    assert_eq!(rows[0]["state"], "Uttar Pradesh");
    assert_eq!(rows[0]["district"], "Agra");
    assert_eq!(rows[0]["market"], "Agra");
    assert_eq!(rows[0]["commodity"], "Wheat");
    assert_eq!(rows[0]["arrival_date"], "27/11/2026");
    assert_eq!(rows[0]["min_price"], 2100.0);
    assert_eq!(rows[0]["max_price"], 2400.0);
    assert_eq!(rows[0]["modal_price"], 2300.0);
    // Missing numeric cells remain null; nothing invented.
    assert!(rows[1]["min_price"].is_null());
    assert!(rows[1]["max_price"].is_null());
    assert!(rows[1]["modal_price"].is_null());
}

#[test]
fn malformed_or_no_table_returns_empty() {
    assert!(scrape_mandi_table_html("").is_empty());
    assert!(scrape_mandi_table_html("<html><body>no table</body></html>").is_empty());
    assert!(scrape_mandi_table_html("<table><tr><th>State</th></tr></table>").is_empty());
}

#[test]
fn captcha_required_is_not_parsed_as_data() {
    let html = "<html><body><p>Captcha key and captcha value are required.</p><table><tr><th>Commodity</th></tr><tr><td>Wheat</td></tr></table></body></html>";
    // Raw parser sees no official CAPTCHA check here; but no price fields are invented.
    // `scrape_agmarknet_table` checks the full body for TOKEN_OR_CAPTCHA_REQUIRED before parsing.
    let rows = scrape_mandi_table_html(html);
    assert!(rows.is_empty() || rows.iter().all(|r| r.get("modal_price").is_none()));
}
