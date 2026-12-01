use super::super::model::NodeTestResponse;
use super::samples::average_absolute_jitter;
use reqwest::Client;
use std::time::{Duration, Instant};

async fn probe_url_once(client: &Client, url: &str, timeout_ms: u64) -> Result<(u16, u64), String> {
    let started = Instant::now();
    let response = tokio::time::timeout(
        Duration::from_millis(timeout_ms.max(1)),
        client.get(url).send(),
    )
    .await
    .map_err(|_| format!("请求超时（{timeout_ms} ms）"))?
    .map_err(|error| error.to_string())?;
    Ok((
        response.status().as_u16(),
        started.elapsed().as_millis().max(1) as u64,
    ))
}

// 连续采集 5 次响应延迟；单次失败不作废其他样本。
async fn probe_url_samples(
    client: &Client,
    url: &str,
    timeout_ms: u64,
) -> Result<(u16, Vec<u64>), String> {
    let mut status = None;
    let mut samples = Vec::with_capacity(5);
    let mut last_error = None;
    for _ in 0..5 {
        match probe_url_once(client, url, timeout_ms).await {
            Ok((sample_status, latency)) => {
                status = Some(sample_status);
                samples.push(latency);
            }
            Err(error) => last_error = Some(error),
        }
    }
    if samples.is_empty() {
        return Err(last_error.unwrap_or_else(|| "没有取得有效延迟样本".to_string()));
    }
    Ok((status.unwrap_or_default(), samples))
}

// 以相邻样本绝对差的均值表示延迟或吞吐量波动。
pub(in crate::modules::testing) async fn test_url204(
    client: &Client,
    primary_url: &str,
    backup_url: Option<&str>,
    warmup_timeout_ms: u64,
    measurement_timeout_ms: u64,
) -> NodeTestResponse {
    let _ = probe_url_once(client, primary_url, warmup_timeout_ms).await;
    let primary = probe_url_samples(client, primary_url, measurement_timeout_ms).await;
    let result = match primary {
        Ok(value) => Ok(value),
        Err(primary_error) => match backup_url.filter(|value| !value.is_empty()) {
            Some(backup) => probe_url_samples(client, backup, measurement_timeout_ms)
                .await
                .map_err(|backup_error| {
                    format!("主地址：{primary_error}；备用地址：{backup_error}")
                }),
            None => Err(primary_error),
        },
    };
    match result {
        Ok((status, samples)) => {
            let values = samples
                .iter()
                .map(|value| *value as f64)
                .collect::<Vec<_>>();
            let average = (values.iter().sum::<f64>() / values.len() as f64).round() as u64;
            NodeTestResponse {
                success: (200..400).contains(&status),
                latency_ms: Some(average),
                latency_min_ms: samples.iter().min().copied(),
                latency_max_ms: samples.iter().max().copied(),
                latency_jitter_ms: average_absolute_jitter(&values),
                latency_samples_ms: samples,
                status_code: Some(status),
                ..NodeTestResponse::default()
            }
        }
        Err(error) => NodeTestResponse::error(format!("204 请求失败：{error}")),
    }
}
