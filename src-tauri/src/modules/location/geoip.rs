use std::{collections::HashMap, net::IpAddr, path::Path};

const MAX_GEOIP_FILE_BYTES: u64 = 256 * 1024 * 1024;
const MAX_GEOIP_FIELD_BYTES: u64 = 32 * 1024 * 1024;

pub(super) struct GeoIpDatabase {
    ranges: HashMap<(Vec<u8>, u8), String>,
}

impl GeoIpDatabase {
    pub(super) fn lookup(&self, address: IpAddr) -> Option<String> {
        let raw = match address {
            IpAddr::V4(value) => value.octets().to_vec(),
            IpAddr::V6(value) => {
                let bytes = value.octets();
                if bytes[..10].iter().all(|byte| *byte == 0) && bytes[10..12] == [0xff, 0xff] {
                    bytes[12..].to_vec()
                } else {
                    bytes.to_vec()
                }
            }
        };
        for prefix in (0..=raw.len() * 8).rev() {
            if let Some(country) = self
                .ranges
                .get(&(masked_address(&raw, prefix as u8), prefix as u8))
            {
                return Some(country.clone());
            }
        }
        None
    }

    fn add_range(&mut self, address: &[u8], prefix: u8, country: String) {
        self.ranges
            .insert((masked_address(address, prefix), prefix), country);
    }
}

pub(super) fn load_geoip_database(path: &Path) -> Option<GeoIpDatabase> {
    let metadata = std::fs::metadata(path).ok()?;
    if !metadata.is_file() || metadata.len() == 0 || metadata.len() > MAX_GEOIP_FILE_BYTES {
        return None;
    }
    let bytes = std::fs::read(path).ok()?;
    parse_geoip_database(&bytes)
}

fn parse_geoip_database(bytes: &[u8]) -> Option<GeoIpDatabase> {
    let mut database = GeoIpDatabase {
        ranges: HashMap::new(),
    };
    let mut position = 0;
    while position < bytes.len() {
        let tag = read_varint(bytes, &mut position)? as u32;
        let field = tag >> 3;
        let wire_type = tag & 7;
        if field == 1 && wire_type == 2 {
            let geo_ip = read_length_delimited(bytes, &mut position)?;
            read_geo_ip(geo_ip, &mut database)?;
        } else {
            skip_field(bytes, &mut position, wire_type)?;
        }
    }
    Some(database)
}

fn read_geo_ip(bytes: &[u8], database: &mut GeoIpDatabase) -> Option<()> {
    let mut position = 0;
    let mut country = None;
    let mut reverse_match = false;
    let mut cidrs = Vec::new();
    while position < bytes.len() {
        let tag = read_varint(bytes, &mut position)? as u32;
        let field = tag >> 3;
        let wire_type = tag & 7;
        match (field, wire_type) {
            (1, 2) => {
                country = std::str::from_utf8(read_length_delimited(bytes, &mut position)?)
                    .ok()
                    .map(|value| value.to_string());
            }
            (2, 2) => cidrs.push(read_length_delimited(bytes, &mut position)?),
            (3, 0) => reverse_match = read_varint(bytes, &mut position)? != 0,
            _ => skip_field(bytes, &mut position, wire_type)?,
        }
    }
    if reverse_match {
        return Some(());
    }
    let country = country.as_deref().and_then(normalize_country_code);
    let Some(country) = country else {
        return Some(());
    };
    for cidr in cidrs {
        if let Some((address, prefix)) = read_cidr(cidr) {
            database.add_range(&address, prefix, country.clone());
        }
    }
    Some(())
}

fn read_cidr(bytes: &[u8]) -> Option<(Vec<u8>, u8)> {
    let mut position = 0;
    let mut address = None;
    let mut prefix = None;
    while position < bytes.len() {
        let tag = read_varint(bytes, &mut position)? as u32;
        let field = tag >> 3;
        let wire_type = tag & 7;
        match (field, wire_type) {
            (1, 2) => address = Some(read_length_delimited(bytes, &mut position)?.to_vec()),
            (2, 0) => prefix = Some(read_varint(bytes, &mut position)?),
            _ => skip_field(bytes, &mut position, wire_type)?,
        }
    }
    let address = address?;
    let prefix = u8::try_from(prefix?).ok()?;
    if !matches!(address.len(), 4 | 16) || prefix as usize > address.len() * 8 {
        return None;
    }
    Some((address, prefix))
}

fn read_varint(bytes: &[u8], position: &mut usize) -> Option<u64> {
    let mut result = 0_u64;
    for index in 0..10 {
        let byte = *bytes.get(*position)?;
        *position += 1;
        let part = u64::from(byte & 0x7f);
        if index == 9 && part > 1 {
            return None;
        }
        result |= part << (index * 7);
        if byte & 0x80 == 0 {
            return Some(result);
        }
    }
    None
}

fn read_length_delimited<'a>(bytes: &'a [u8], position: &mut usize) -> Option<&'a [u8]> {
    let length = read_varint(bytes, position)?;
    if length > MAX_GEOIP_FIELD_BYTES {
        return None;
    }
    let length = usize::try_from(length).ok()?;
    let end = (*position).checked_add(length)?;
    let value = bytes.get(*position..end)?;
    *position = end;
    Some(value)
}

fn skip_field(bytes: &[u8], position: &mut usize, wire_type: u32) -> Option<()> {
    match wire_type {
        0 => {
            read_varint(bytes, position)?;
        }
        1 => skip_bytes(bytes, position, 8)?,
        2 => {
            let length = read_varint(bytes, position)?;
            if length > MAX_GEOIP_FIELD_BYTES {
                return None;
            }
            skip_bytes(bytes, position, usize::try_from(length).ok()?)?;
        }
        5 => skip_bytes(bytes, position, 4)?,
        _ => return None,
    }
    Some(())
}

fn skip_bytes(bytes: &[u8], position: &mut usize, count: usize) -> Option<()> {
    let end = (*position).checked_add(count)?;
    if end > bytes.len() {
        return None;
    }
    *position = end;
    Some(())
}

fn masked_address(address: &[u8], prefix: u8) -> Vec<u8> {
    let mut masked = address.to_vec();
    let full_bytes = usize::from(prefix / 8);
    let remaining_bits = prefix % 8;
    if remaining_bits > 0 && full_bytes < masked.len() {
        masked[full_bytes] &= 0xff << (8 - remaining_bits);
    }
    let zero_from = full_bytes + usize::from(remaining_bits > 0);
    let zero_from = zero_from.min(masked.len());
    masked[zero_from..].fill(0);
    masked
}

pub(super) fn normalize_country_code(value: &str) -> Option<String> {
    let code = value.trim();
    (code.len() == 2 && code.bytes().all(|byte| byte.is_ascii_alphabetic()))
        .then(|| code.to_ascii_uppercase())
}
