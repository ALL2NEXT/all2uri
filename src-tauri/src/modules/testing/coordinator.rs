use super::{
    model::{NodeTestRequest, NodeTestResponse},
    probes::{
        bandwidth::{BANDWIDTH_WARMUP_MS, test_bandwidth},
        entry::test_entry,
        exit::test_exit,
        tcping::tcping,
        unlock::test_unlock,
        url204::test_url204,
    },
};
use crate::infrastructure::engine::{CoreKind, CoreProcess};

const DEFAULT_TEST_TIMEOUT_MS: u64 = 10_000;
const DEFAULT_TCPING_TIMEOUT_MS: u64 = 2_000;
const DEFAULT_ENTRY_DNS_TIMEOUT_MS: u64 = 5_000;
const DEFAULT_204_WARMUP_TIMEOUT_MS: u64 = 4_000;
const DEFAULT_204_MEASUREMENT_TIMEOUT_MS: u64 = 1_000;
const DEFAULT_UNLOCK_SERVICE_TIMEOUT_MS: u64 = 3_000;
const DEFAULT_BANDWIDTH_DURATION_MS: u64 = 3_000;
const DEFAULT_204_URL: &str = "https://www.google.com/generate_204";
const DEFAULT_204_BACKUP_URL: &str = "https://www.gstatic.com/generate_204";
const DEFAULT_BANDWIDTH_URL: &str = "https://speed.cloudflare.com/__down?bytes=25000000";

pub(super) async fn run_test(
    app: &tauri::AppHandle,
    mut request: NodeTestRequest,
) -> Result<NodeTestResponse, String> {
    // 缺少前端参数时，后端回退值也与设置页默认值保持一致。
    let (default_timeout_ms, min_timeout_ms) = match request.kind.as_str() {
        "tcping" => (DEFAULT_TCPING_TIMEOUT_MS, 500),
        "entry" => (DEFAULT_ENTRY_DNS_TIMEOUT_MS, 1_000),
        "url204" => (DEFAULT_204_MEASUREMENT_TIMEOUT_MS, 1_000),
        "unlock" => (DEFAULT_UNLOCK_SERVICE_TIMEOUT_MS, 1_000),
        _ => (DEFAULT_TEST_TIMEOUT_MS, 1_000),
    };
    let timeout_ms = request
        .timeout_ms
        .unwrap_or(default_timeout_ms)
        .clamp(min_timeout_ms, 120_000);
    if request.kind == "tcping" {
        return Ok(tcping(&request.server, request.port, timeout_ms).await);
    }
    if request.kind == "entry" {
        return Ok(test_entry(
            &request.server,
            request.port,
            request.entry_dns_url.as_deref(),
            request.entry_ip_family.as_deref().unwrap_or("all"),
            timeout_ms,
            request.entry_dns_retries.unwrap_or(0),
            request.detect_cdn_type.unwrap_or(true),
        )
        .await);
    }
    if request.outbound.is_none() && request.endpoint.is_none() {
        return Ok(NodeTestResponse::error("当前节点没有可用的代理核心配置"));
    }
    let warmup_timeout_ms = request
        .warmup_timeout_ms
        .unwrap_or_else(|| {
            if request.kind == "url204" {
                DEFAULT_204_WARMUP_TIMEOUT_MS
            } else {
                timeout_ms
            }
        })
        .clamp(1_000, 120_000);
    let measurement_timeout_ms = request
        .measurement_timeout_ms
        .unwrap_or_else(|| {
            if request.kind == "url204" {
                DEFAULT_204_MEASUREMENT_TIMEOUT_MS
            } else {
                timeout_ms
            }
        })
        .clamp(1_000, 120_000);
    let bandwidth_duration_ms = request
        .duration_ms
        .unwrap_or(DEFAULT_BANDWIDTH_DURATION_MS)
        .clamp(1_000, 60_000);
    let client_timeout_ms = if request.kind == "bandwidth" {
        timeout_ms.max(bandwidth_duration_ms + BANDWIDTH_WARMUP_MS + 5_000)
    } else {
        timeout_ms
            .max(warmup_timeout_ms)
            .max(measurement_timeout_ms)
    };
    let core = CoreProcess::start(
        app,
        request.core.unwrap_or(CoreKind::SingBox),
        request.outbound.take(),
        request.endpoint.take(),
    )
    .await?;
    let client = core.proxy_client(client_timeout_ms)?;
    Ok(match request.kind.as_str() {
        "url204" => {
            test_url204(
                &client,
                request.url.as_deref().unwrap_or(DEFAULT_204_URL),
                Some(
                    request
                        .backup_url
                        .as_deref()
                        .unwrap_or(DEFAULT_204_BACKUP_URL),
                ),
                warmup_timeout_ms,
                measurement_timeout_ms,
            )
            .await
        }
        "bandwidth" => {
            test_bandwidth(
                &core,
                client_timeout_ms,
                request.url.as_deref().unwrap_or(DEFAULT_BANDWIDTH_URL),
                bandwidth_duration_ms,
                request.bandwidth_streams.unwrap_or(4),
            )
            .await
        }
        "exit" => test_exit(&client, &request, timeout_ms).await,
        "unlock" => {
            test_unlock(
                &client,
                request.unlock_service_ids.as_deref(),
                request.unlock_request_concurrency.unwrap_or(4),
            )
            .await
        }
        other => NodeTestResponse::error(format!("未知测试类型：{other}")),
    })
}
