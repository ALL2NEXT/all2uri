use super::super::model::{BandwidthSample, NodeTestResponse};
use super::samples::average_absolute_jitter;
use crate::infrastructure::engine::CoreProcess;
use reqwest::Client;
use std::time::{Duration, Instant};
use tokio::task::JoinSet;

pub(in crate::modules::testing) const BANDWIDTH_WARMUP_MS: u64 = 1_000;

async fn download_stream(
    client: Client,
    url: String,
    measure_at: Instant,
    deadline: Instant,
    sample_count: usize,
) -> Result<Vec<u64>, String> {
    let mut samples = vec![0u64; sample_count];
    while Instant::now() < deadline {
        let remaining = deadline.saturating_duration_since(Instant::now());
        let response = match tokio::time::timeout(remaining, client.get(&url).send()).await {
            Ok(Ok(response)) => response,
            Ok(Err(error)) => return Err(format!("下载请求失败：{error}")),
            Err(_) => break,
        };
        if !response.status().is_success() {
            return Err(format!("带宽地址返回 HTTP {}", response.status()));
        }
        let mut response = response;
        loop {
            let remaining = deadline.saturating_duration_since(Instant::now());
            if remaining.is_zero() {
                break;
            }
            match tokio::time::timeout(remaining, response.chunk()).await {
                Ok(Ok(Some(chunk))) => {
                    let now = Instant::now();
                    if now >= measure_at && now < deadline {
                        let index = (now.saturating_duration_since(measure_at).as_millis() / 1_000)
                            .min((sample_count - 1) as u128)
                            as usize;
                        samples[index] += chunk.len() as u64;
                    }
                }
                Ok(Ok(None)) => break,
                Ok(Err(error)) => return Err(format!("带宽读取失败：{error}")),
                Err(_) => break,
            }
        }
    }
    Ok(samples)
}

pub(in crate::modules::testing) async fn test_bandwidth(
    core: &CoreProcess,
    timeout_ms: u64,
    url: &str,
    duration_ms: u64,
    stream_count: usize,
) -> NodeTestResponse {
    let duration_ms = duration_ms.clamp(1_000, 60_000);
    let duration = Duration::from_millis(duration_ms);
    let warmup = Duration::from_millis(BANDWIDTH_WARMUP_MS);
    let started = Instant::now();
    let measure_at = started + warmup;
    let deadline = measure_at + duration;
    let sample_count = duration_ms.div_ceil(1_000) as usize;
    let mut tasks = JoinSet::new();

    // 每条下载流使用独立客户端连接池，避免多路下载复用同一条 HTTP/2 连接。
    for _ in 0..stream_count.clamp(1, 8) {
        let client = match core.proxy_client(timeout_ms) {
            Ok(client) => client,
            Err(error) => return NodeTestResponse::error(error),
        };
        let url = url.to_string();
        tasks.spawn(async move {
            download_stream(client, url, measure_at, deadline, sample_count).await
        });
    }

    // 预热期间的数据不计入结果；正式窗口按约 1 秒分桶。
    let mut total_samples = vec![0u64; sample_count];
    let mut stream_errors = Vec::new();
    while let Some(result) = tasks.join_next().await {
        match result {
            Ok(Ok(samples)) => {
                for (total, sample) in total_samples.iter_mut().zip(samples) {
                    *total += sample;
                }
            }
            Ok(Err(error)) => stream_errors.push(error),
            Err(error) => stream_errors.push(format!("下载任务失败：{error}")),
        }
    }

    let total_bytes = total_samples.iter().sum::<u64>();
    if total_bytes == 0 {
        let detail = stream_errors
            .first()
            .cloned()
            .unwrap_or_else(|| "未收到带宽测试数据".to_string());
        return NodeTestResponse::error(detail);
    }

    let samples = total_samples
        .into_iter()
        .enumerate()
        .map(|(index, bytes)| {
            let sample_duration_ms = duration_ms
                .saturating_sub(index as u64 * 1_000)
                .clamp(1, 1_000);
            let seconds = sample_duration_ms as f64 / 1_000.0;
            BandwidthSample {
                duration_ms: sample_duration_ms,
                mbps: bytes as f64 * 8.0 / seconds / 1_000_000.0,
            }
        })
        .collect::<Vec<_>>();
    let average_mbps = total_bytes as f64 * 8.0 / (duration_ms as f64 / 1_000.0) / 1_000_000.0;
    let max_mbps = samples
        .iter()
        .map(|sample| sample.mbps)
        .fold(0.0_f64, f64::max);
    let jitter_mbps =
        average_absolute_jitter(&samples.iter().map(|sample| sample.mbps).collect::<Vec<_>>());

    NodeTestResponse {
        success: true,
        download_mbps: Some(average_mbps),
        download_max_mbps: Some(max_mbps),
        download_jitter_mbps: jitter_mbps,
        download_samples: samples,
        ..NodeTestResponse::default()
    }
}
