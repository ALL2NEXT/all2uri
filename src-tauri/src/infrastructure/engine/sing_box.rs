use serde_json::{Value, json};

pub(super) fn config(
    port: u16,
    outbound: Option<Value>,
    endpoint: Option<Value>,
) -> Result<Value, String> {
    if outbound.is_none() && endpoint.is_none() {
        return Err("当前节点没有可用的 sing-box 配置".to_string());
    }
    let mut outbounds = Vec::new();
    if let Some(outbound) = outbound {
        outbounds.push(outbound);
    }
    outbounds.push(json!({ "type": "direct", "tag": "direct" }));
    let mut config = json!({
        "log": { "level": "error", "timestamp": false },
        "dns": { "servers": [{ "type": "local", "tag": "dns-local" }] },
        "inbounds": [{ "type": "mixed", "tag": "test-in", "listen": "127.0.0.1", "listen_port": port }],
        "outbounds": outbounds,
        "route": { "final": "proxy", "default_domain_resolver": "dns-local" }
    });
    if let Some(endpoint) = endpoint {
        config["endpoints"] = json!([endpoint]);
    }
    Ok(config)
}
