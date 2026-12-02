use super::{super::model::NodeTestResponse, address::cdn_provider, dns::resolve_entries};
use std::net::IpAddr;

pub(in crate::modules::testing) async fn test_entry(
    server: &str,
    port: u16,
    resolver_url: Option<&str>,
    family: &str,
    timeout_ms: u64,
    retries: usize,
    detect_cdn_type: bool,
) -> NodeTestResponse {
    let entries =
        match resolve_entries(server, port, resolver_url, family, timeout_ms, retries).await {
            Ok(entries) => entries,
            Err(error) => return NodeTestResponse::error(format!("入口 IP 查询失败：{error}")),
        };
    let provider = detect_cdn_type
        .then(|| {
            entries
                .iter()
                .filter_map(|value| value.parse::<IpAddr>().ok())
                .find_map(cdn_provider)
                .map(str::to_string)
        })
        .flatten();
    NodeTestResponse {
        success: true,
        entry_ips: entries,
        cdn_type_detected: Some(detect_cdn_type),
        cdn_provider: provider,
        ..NodeTestResponse::default()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[tokio::test]
    async fn entry_detection_reports_cdn_and_non_cdn_entries() {
        let cdn = test_entry("104.16.0.1", 443, None, "all", 5_000, 0, true).await;
        assert!(cdn.success);
        assert_eq!(cdn.cdn_type_detected, Some(true));
        assert_eq!(cdn.entry_ips, vec!["104.16.0.1".to_string()]);
        assert_eq!(cdn.cdn_provider.as_deref(), Some("Cloudflare"));

        let non_cdn = test_entry("8.8.8.8", 443, None, "all", 5_000, 0, true).await;
        assert!(non_cdn.success);
        assert_eq!(non_cdn.cdn_type_detected, Some(true));
        assert_eq!(non_cdn.entry_ips, vec!["8.8.8.8".to_string()]);
        assert!(non_cdn.cdn_provider.is_none());

        let not_detected = test_entry("8.8.8.8", 443, None, "all", 5_000, 0, false).await;
        assert!(not_detected.success);
        assert_eq!(not_detected.cdn_type_detected, Some(false));
        assert!(not_detected.cdn_provider.is_none());
    }
}
