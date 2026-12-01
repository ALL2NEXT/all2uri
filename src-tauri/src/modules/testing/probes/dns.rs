use super::address::{is_ip, matches_ip_family};
use crate::infrastructure::network::resolve_addresses;
use reqwest::{Client, header::ACCEPT};
use serde_json::Value;
use std::{net::IpAddr, time::Duration};

async fn query_doh(
    resolver: &Client,
    resolver_url: &str,
    server: &str,
    record_type: &str,
) -> Result<Vec<String>, String> {
    let response = resolver
        .get(resolver_url)
        .query(&[("name", server), ("type", record_type)])
        .header(ACCEPT, "application/dns-json")
        .send()
        .await
        .map_err(|error| error.to_string())?;
    let status = response.status();
    if !status.is_success() {
        return Err(format!("DNS 查询失败，HTTP {status}"));
    }
    let body = response.text().await.map_err(|error| error.to_string())?;
    let value = serde_json::from_str::<Value>(&body).map_err(|error| error.to_string())?;
    let addresses = value
        .get("Answer")
        .and_then(Value::as_array)
        .into_iter()
        .flatten()
        .filter_map(|answer| answer.get("data").and_then(Value::as_str))
        .filter(|address| is_ip(address))
        .map(str::to_string)
        .collect();
    Ok(addresses)
}

pub(super) async fn resolve_entries(
    server: &str,
    port: u16,
    resolver_url: Option<&str>,
    family: &str,
    timeout_ms: u64,
    retries: usize,
) -> Result<Vec<String>, String> {
    if let Ok(address) = server.parse::<IpAddr>() {
        return if matches_ip_family(address, family) {
            Ok(vec![address.to_string()])
        } else {
            Err("节点服务器 IP 与所选地址类型不匹配".to_string())
        };
    }

    let timeout_duration = Duration::from_millis(timeout_ms.clamp(1_000, 30_000));
    let mut last_error = "DNS 查询没有返回 IP 地址".to_string();
    for _ in 0..=retries.min(5) {
        let lookup_result = if let Some(resolver_url) = resolver_url {
            match Client::builder().timeout(timeout_duration).build() {
                Ok(resolver) => {
                    let (ipv4, ipv6) = tokio::join!(
                        query_doh(&resolver, resolver_url, server, "A"),
                        query_doh(&resolver, resolver_url, server, "AAAA"),
                    );
                    match (ipv4, ipv6) {
                        (Ok(mut ipv4), Ok(mut ipv6)) => {
                            ipv4.append(&mut ipv6);
                            Ok(ipv4)
                        }
                        (Ok(addresses), Err(_)) | (Err(_), Ok(addresses)) => Ok(addresses),
                        (Err(error), Err(_)) => Err(error),
                    }
                }
                Err(error) => Err(error.to_string()),
            }
        } else {
            match tokio::time::timeout(timeout_duration, resolve_addresses(server, port)).await {
                Ok(Ok(addresses)) => Ok(addresses
                    .into_iter()
                    .map(|address| address.ip().to_string())
                    .collect()),
                Ok(Err(error)) => Err(error.to_string()),
                Err(_) => Err("DNS 查询超时".to_string()),
            }
        };

        match lookup_result {
            Ok(addresses) => {
                let mut addresses: Vec<String> = addresses
                    .into_iter()
                    .filter_map(|value| value.parse::<IpAddr>().ok())
                    .filter(|address| matches_ip_family(*address, family))
                    .map(|address| address.to_string())
                    .collect();
                addresses.sort();
                addresses.dedup();
                if !addresses.is_empty() {
                    return Ok(addresses);
                }
                last_error = "DNS 查询没有返回所选地址类型的 IP".to_string();
            }
            Err(error) => last_error = error,
        }
    }
    Err(last_error)
}
