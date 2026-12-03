use super::dns::resolve_entries;
use super::{
    super::model::NodeTestResponse,
    address::{cdn_provider, matches_ip_family},
};
use reqwest::Client;
use std::{net::IpAddr, time::Duration};

const EXIT_IP_QUERY_SOURCES: &[(&str, &str, &str)] = &[
    ("ipify_ipv4", "https://api.ipify.org", "ipv4"),
    ("ipify_ipv6", "https://api6.ipify.org", "ipv6"),
    ("ipify_dual", "https://api64.ipify.org", "dual"),
];

fn ordered_exit_ip_sources(
    source_ids: &[String],
    family: &str,
    prefer_ipv6: bool,
) -> Vec<(&'static str, &'static str, &'static str)> {
    let preferred_id = if family == "ipv6" || (family == "auto" && prefer_ipv6) {
        "ipify_ipv6"
    } else {
        "ipify_ipv4"
    };
    let selected = if source_ids.is_empty() {
        EXIT_IP_QUERY_SOURCES
            .iter()
            .map(|source| source.0.to_string())
            .collect::<Vec<_>>()
    } else {
        source_ids.to_vec()
    };
    let mut sources: Vec<_> = selected
        .iter()
        .filter_map(|id| EXIT_IP_QUERY_SOURCES.iter().find(|source| source.0 == id))
        .filter(|source| family == "auto" || source.2 == "dual" || source.2 == family)
        .copied()
        .collect();
    if family == "auto" && source_ids.is_empty() {
        sources.sort_by_key(|source| {
            if source.0 == preferred_id {
                0
            } else if source.2 == "dual" {
                1
            } else {
                2
            }
        });
    }
    sources
}

async fn fetch_exit_ip(
    client: &Client,
    sources: &[(&str, &str, &str)],
    family: &str,
    timeout_ms: u64,
    retries: usize,
) -> Option<String> {
    for (_, url, _) in sources {
        for _ in 0..=retries.min(5) {
            let request = async {
                let response = client.get(*url).send().await.ok()?;
                if response.status().as_u16() != 200 {
                    return None;
                }
                let body = response.text().await.ok()?;
                body.trim().parse::<IpAddr>().ok()
            };
            let address = tokio::time::timeout(
                Duration::from_millis(timeout_ms.clamp(1_000, 30_000)),
                request,
            )
            .await
            .ok()
            .flatten();
            if let Some(address) = address.filter(|address| matches_ip_family(*address, family)) {
                return Some(address.to_string());
            }
        }
    }
    None
}

pub(in crate::modules::testing) async fn test_exit(
    client: &Client,
    request: &super::super::model::NodeTestRequest,
    timeout_ms: u64,
) -> NodeTestResponse {
    let family = request.exit_ip_family.as_deref().unwrap_or("auto");
    let source_ids = request.exit_ip_sources.as_deref().unwrap_or(&[]);
    let retries = request.exit_ip_retries.unwrap_or(0);
    let detect_cdn_type = request.detect_cdn_type.unwrap_or(true);
    let prefer_ipv6 = if family == "auto" && source_ids.is_empty() {
        resolve_entries(&request.server, request.port, None, "all", 5_000, 0)
            .await
            .is_ok_and(|entries| {
                !entries.is_empty()
                    && entries
                        .iter()
                        .filter_map(|value| value.parse::<IpAddr>().ok())
                        .all(|address| address.is_ipv6())
            })
    } else {
        false
    };
    let sources = ordered_exit_ip_sources(source_ids, family, prefer_ipv6);
    if sources.is_empty() {
        return NodeTestResponse::error("没有启用与所选 IP 地址族匹配的出口查询源");
    }
    let Some(exit_ip) = fetch_exit_ip(client, &sources, family, timeout_ms, retries).await else {
        return NodeTestResponse::error(
            "\u{65e0}\u{6cd5}\u{83b7}\u{53d6}\u{6709}\u{6548}\u{51fa}\u{53e3} IP",
        );
    };
    let provider = detect_cdn_type
        .then(|| {
            exit_ip
                .parse::<IpAddr>()
                .ok()
                .and_then(cdn_provider)
                .map(str::to_string)
        })
        .flatten();
    NodeTestResponse {
        success: true,
        exit_ip: Some(exit_ip),
        cdn_type_detected: Some(detect_cdn_type),
        cdn_provider: provider,
        ..NodeTestResponse::default()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn configured_source_order_is_kept_and_respects_the_selected_family() {
        let ids = ["ipify_dual", "ipify_ipv4", "ipify_ipv6"].map(str::to_string);
        let ordered_ids = |family| {
            ordered_exit_ip_sources(&ids, family, true)
                .into_iter()
                .map(|source| source.0)
                .collect::<Vec<_>>()
        };
        assert_eq!(
            ordered_ids("auto"),
            ["ipify_dual", "ipify_ipv4", "ipify_ipv6"]
        );
        assert_eq!(ordered_ids("ipv6"), ["ipify_dual", "ipify_ipv6"]);
        assert_eq!(
            ordered_exit_ip_sources(&[], "auto", true)[0].0,
            "ipify_ipv6"
        );
        assert_eq!(
            ordered_exit_ip_sources(&[], "auto", false)[0].0,
            "ipify_ipv4"
        );
    }
}
