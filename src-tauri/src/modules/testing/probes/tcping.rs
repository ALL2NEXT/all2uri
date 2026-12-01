use super::super::model::NodeTestResponse;
use std::time::{Duration, Instant};
use tokio::net::TcpStream;

pub(in crate::modules::testing) async fn tcping(
    server: &str,
    port: u16,
    timeout_ms: u64,
) -> NodeTestResponse {
    let started = Instant::now();
    match tokio::time::timeout(
        Duration::from_millis(timeout_ms),
        TcpStream::connect((server, port)),
    )
    .await
    {
        Ok(Ok(_)) => NodeTestResponse {
            success: true,
            latency_ms: Some(started.elapsed().as_millis().max(1) as u64),
            ..NodeTestResponse::default()
        },
        Ok(Err(error)) => NodeTestResponse::error(format!("TCP 连接失败：{error}")),
        Err(_) => NodeTestResponse::error(format!("TCP 连接超时（{timeout_ms} ms）")),
    }
}
