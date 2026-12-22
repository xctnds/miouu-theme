import crypto from 'node:crypto'

const WS_GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11'

function createMockData() {
  const now = Date.now()
  const day = 86400000

  let themeOptions = {
    card_columns: 4,
    max_latency_items: 4,
    show_latency_blocks: true,
    latency_threshold_mode: 'regional'
  }

  const makeLatencyWindow = (baseCt, baseCu, baseCm, baseBd, options = {}) => {
    const ping = []
    const loss = []
    const count = options.count ?? 20
    for (let i = count - 1; i >= 0; i--) {
      const ts = now - i * 6 * 60 * 1000
      const jitter = (seed) => Math.round((Math.sin(i * 0.7 + seed) + Math.cos(i * 0.35 + seed)) * 4)
      const isCtNull = options.timeoutAt?.ct?.includes(i)
      const isCuNull = options.timeoutAt?.cu?.includes(i)
      const isCmNull = options.timeoutAt?.cm?.includes(i)
      const isBdDisabled = options.disableBd
      const ctVal = isCtNull ? null : Math.max(0, options.override?.ct?.[i] ?? baseCt + jitter(1))
      const cuVal = isCuNull ? null : Math.max(0, options.override?.cu?.[i] ?? baseCu + jitter(2))
      const cmVal = isCmNull ? null : Math.max(0, options.override?.cm?.[i] ?? baseCm + jitter(3))
      const bdVal = isBdDisabled ? false : Math.max(0, options.override?.bd?.[i] ?? baseBd + jitter(4))
      ping.push({ ts, ct: ctVal, cu: cuVal, cm: cmVal, bd: bdVal })
      loss.push({
        ts,
        ct: isCtNull ? 100 : (i === 5 && options.hasLoss ? 2.5 : 0),
        cu: isCuNull ? 100 : 0,
        cm: isCmNull ? 100 : (i === 6 && options.hasLoss ? 6.5 : 0),
        bd: isBdDisabled ? false : 0
      })
    }
    return { ping, loss }
  }

  const servers = [
    {
      id: 'hk-edge-01',
      name: 'HK-Edge-01',
      server_group: 'Asia',
      tags: 'CN2,GIA,主力',
      price: '29.90',
      billing_cycle: 'month',
      auto_renewal: '1',
      currency: '¥',
      expire_date: new Date(now + 24 * day).toISOString().slice(0, 10),
      traffic_limit: '1TB',
      traffic_calc_type: 'total',
      reset_day: 1,
      report_interval: 60,
      wss_report_interval: 2,
      is_hidden: '0',
      sort_order: 1,
      cpu: 18.4,
      load_avg: '0.32 0.28 0.24',
      net_in_speed: 4_820_000,
      net_out_speed: 9_640_000,
      net_rx: 214_748_364_800,
      net_tx: 429_496_729_600,
      net_rx_monthly: 180_000_000_000,
      net_tx_monthly: 290_000_000_000,
      processes: 148,
      tcp_conn: 62,
      udp_conn: 8,
      ping_ct: 24,
      ping_cu: 36,
      ping_cm: 29,
      ping_bd: 18,
      ping_node_1: 12,
      ping_node_2: false,
      ping_node_3: false,
      ping_node_4: false,
      loss_ct: 0,
      loss_cu: 0,
      loss_cm: 0,
      loss_bd: 0,
      loss_node_1: 0,
      loss_node_2: false,
      loss_node_3: false,
      loss_node_4: false,
      ...makeLatencyWindow(24, 36, 29, 18),
      ram_total: 4096,
      ram_used: 1840,
      swap_total: 2048,
      swap_used: 120,
      disk_total: 61440,
      disk_used: 21504,
      disk: {
        read_bps: 182_400,
        write_bps: 642_000,
        read_iops: 14,
        write_iops: 31,
        await_ms: 1.2,
        util: 4.5
      },
      cpu_cores: 2,
      cpu_info: 'Intel Xeon Platinum 8259CL',
      gpu_info: [],
      arch: 'x86_64',
      os: 'Debian 12',
      kernel_version: '6.1.0-28-amd64',
      region: 'HK',
      ip_v4: '1',
      ip_v6: '1',
      boot_time: String(now - 42 * day),
      agent_version: '1.4.2',
      last_updated: now - 3000,
      timestamp: now - 3000
    },
    {
      id: 'jp-tyo-02',
      name: 'JP-Tokyo-02',
      server_group: 'Asia',
      tags: 'IIJ,Softbank',
      price: '12.00',
      billing_cycle: 'year',
      auto_renewal: '0',
      currency: '$',
      expire_date: new Date(now + 115 * day).toISOString().slice(0, 10),
      traffic_limit: '2TB',
      traffic_calc_type: 'total',
      reset_day: 1,
      report_interval: 60,
      wss_report_interval: 2,
      is_hidden: '0',
      sort_order: 2,
      cpu: 42.6,
      load_avg: '0.88 0.72 0.65',
      net_in_speed: 11_200_000,
      net_out_speed: 14_800_000,
      net_rx: 914_748_364_800,
      net_tx: 829_496_729_600,
      net_rx_monthly: 420_000_000_000,
      net_tx_monthly: 610_000_000_000,
      processes: 204,
      tcp_conn: 118,
      udp_conn: 14,
      ping_ct: 56,
      ping_cu: 48,
      ping_cm: 152,
      ping_bd: 0,
      ping_node_1: false,
      ping_node_2: false,
      ping_node_3: false,
      ping_node_4: false,
      loss_ct: 0,
      loss_cu: 0,
      loss_cm: 2.5,
      loss_bd: 0,
      loss_node_1: false,
      loss_node_2: false,
      loss_node_3: false,
      loss_node_4: false,
      ...makeLatencyWindow(56, 48, 152, 0, {
        hasLoss: true,
        override: {
          ct: { 3: 92, 4: 98, 9: 122 },
          cm: { 1: 158, 2: 149, 5: 132, 6: 96, 12: 72 }
        }
      }),
      ram_total: 8192,
      ram_used: 4680,
      swap_total: 2048,
      swap_used: 340,
      disk_total: 102400,
      disk_used: 58368,
      cpu_cores: 4,
      cpu_info: 'AMD EPYC 7543',
      gpu_info: [{ id: '0', name: 'NVIDIA L4', info: 28.4 }],
      arch: 'x86_64',
      os: 'Ubuntu 24.04 LTS',
      kernel_version: '6.8.0-49-generic',
      region: 'JP',
      ip_v4: '1',
      ip_v6: '1',
      boot_time: String(now - 19 * day),
      agent_version: '1.4.2',
      last_updated: now - 4000,
      timestamp: now - 4000
    },
    {
      id: 'sg-sin-03',
      name: 'SG-Core-03',
      server_group: 'Asia',
      tags: 'BGP,Transit',
      price: '0',
      billing_cycle: 'month',
      auto_renewal: '0',
      currency: '$',
      expire_date: '',
      traffic_limit: '500GB',
      traffic_calc_type: 'out',
      reset_day: 1,
      report_interval: 60,
      wss_report_interval: 2,
      is_hidden: '0',
      sort_order: 3,
      cpu: 7.2,
      load_avg: '0.12 0.14 0.10',
      net_in_speed: 620_000,
      net_out_speed: 1_140_000,
      net_rx: 94_748_364_800,
      net_tx: 129_496_729_600,
      net_rx_monthly: 42_000_000_000,
      net_tx_monthly: 68_000_000_000,
      processes: 96,
      tcp_conn: 29,
      udp_conn: 4,
      ping_ct: 64,
      ping_cu: null,
      ping_cm: 122,
      ping_bd: 72,
      ping_node_1: false,
      ping_node_2: false,
      ping_node_3: false,
      ping_node_4: false,
      loss_ct: 0,
      loss_cu: 100,
      loss_cm: 0,
      loss_bd: 0,
      loss_node_1: false,
      loss_node_2: false,
      loss_node_3: false,
      loss_node_4: false,
      ...makeLatencyWindow(64, 70, 122, 72, { timeoutAt: { cu: [0, 1, 2, 7] } }),
      ram_total: 2048,
      ram_used: 712,
      swap_total: 1024,
      swap_used: 0,
      disk_total: 40960,
      disk_used: 12288,
      cpu_cores: 2,
      cpu_info: 'ARM Neoverse-N1',
      gpu_info: [],
      arch: 'aarch64',
      os: 'Alpine Linux 3.20',
      kernel_version: '6.6.40-lts',
      region: 'SG',
      ip_v4: '1',
      ip_v6: '0',
      boot_time: String(now - 108 * day),
      agent_version: '1.4.2',
      last_updated: now - 2500,
      timestamp: now - 2500
    },
    {
      id: 'us-lax-04',
      name: 'US-LA-04',
      server_group: 'America',
      tags: '9929,优化',
      price: '48.00',
      billing_cycle: 'quarter',
      auto_renewal: '1',
      currency: '$',
      expire_date: new Date(now + 6 * day).toISOString().slice(0, 10),
      traffic_limit: '4TB',
      traffic_calc_type: 'total',
      reset_day: 1,
      report_interval: 60,
      wss_report_interval: 2,
      is_hidden: '0',
      sort_order: 4,
      cpu: 74.5,
      load_avg: '2.40 1.98 1.62',
      net_in_speed: 22_400_000,
      net_out_speed: 19_800_000,
      net_rx: 2_314_748_364_800,
      net_tx: 1_929_496_729_600,
      net_rx_monthly: 1_720_000_000_000,
      net_tx_monthly: 1_480_000_000_000,
      processes: 312,
      tcp_conn: 206,
      udp_conn: 34,
      ping_ct: 146,
      ping_cu: 138,
      ping_cm: 164,
      ping_bd: 150,
      ping_node_1: 151,
      ping_node_2: 162,
      ping_node_3: false,
      ping_node_4: false,
      loss_ct: 0,
      loss_cu: 0,
      loss_cm: 0,
      loss_bd: 0,
      loss_node_1: 0,
      loss_node_2: 0,
      loss_node_3: false,
      loss_node_4: false,
      ...makeLatencyWindow(146, 138, 164, 150, {
        override: {
          cm: { 4: 188, 5: 194, 10: 235 },
          bd: { 2: 148, 8: 155 }
        }
      }),
      ram_total: 16384,
      ram_used: 12900,
      swap_total: 4096,
      swap_used: 920,
      disk_total: 204800,
      disk_used: 165888,
      disk: {
        read_bps: 3_420_000,
        write_bps: 8_120_000,
        read_iops: 112,
        write_iops: 245,
        await_ms: 4.8,
        util: 38.2
      },
      cpu_cores: 8,
      cpu_info: 'AMD EPYC 9654',
      gpu_info: [],
      arch: 'x86_64',
      os: 'AlmaLinux 9.4',
      kernel_version: '5.14.0-427.el9.x86_64',
      region: 'US',
      ip_v4: '1',
      ip_v6: '1',
      boot_time: String(now - 64 * day),
      agent_version: '1.4.2',
      last_updated: now - 1500,
      timestamp: now - 1500
    },
    {
      id: 'de-fra-05',
      name: 'DE-Frankfurt-05',
      server_group: 'Europe',
      tags: 'Storage,Backup',
      price: '4.50',
      billing_cycle: 'month',
      auto_renewal: '1',
      currency: '€',
      expire_date: new Date(now + 18 * day).toISOString().slice(0, 10),
      traffic_limit: '10TB',
      traffic_calc_type: 'total',
      reset_day: 1,
      report_interval: 60,
      wss_report_interval: 2,
      is_hidden: '0',
      sort_order: 5,
      cpu: 14.1,
      load_avg: '0.24 0.30 0.27',
      net_in_speed: 3_150_000,
      net_out_speed: 1_900_000,
      net_rx: 4_124_000_000_000,
      net_tx: 2_890_000_000_000,
      net_rx_monthly: 1_120_000_000_000,
      net_tx_monthly: 780_000_000_000,
      processes: 132,
      tcp_conn: 48,
      udp_conn: 6,
      ping_ct: 184,
      ping_cu: 172,
      ping_cm: 196,
      ping_bd: 165,
      ping_node_1: false,
      ping_node_2: false,
      ping_node_3: false,
      ping_node_4: false,
      loss_ct: 0,
      loss_cu: 0,
      loss_cm: 0,
      loss_bd: 0,
      loss_node_1: false,
      loss_node_2: false,
      loss_node_3: false,
      loss_node_4: false,
      ...makeLatencyWindow(184, 172, 196, 165),
      ram_total: 8192,
      ram_used: 2450,
      swap_total: 2048,
      swap_used: 0,
      disk_total: 512000,
      disk_used: 184320,
      cpu_cores: 4,
      cpu_info: 'Intel Core i5-13500',
      gpu_info: [],
      arch: 'x86_64',
      os: 'Debian 12',
      kernel_version: '6.1.0-28-amd64',
      region: 'DE',
      ip_v4: '1',
      ip_v6: '1',
      boot_time: String(now - 91 * day),
      agent_version: '1.4.1',
      last_updated: now - 3500,
      timestamp: now - 3500
    },
    {
      id: 'kr-icn-06',
      name: 'KR-Seoul-06',
      server_group: 'Asia',
      tags: 'Direct',
      price: '-1',
      billing_cycle: 'year',
      auto_renewal: '0',
      currency: '$',
      expire_date: '',
      traffic_limit: '',
      traffic_calc_type: 'total',
      reset_day: 1,
      report_interval: 60,
      wss_report_interval: 2,
      is_hidden: '0',
      sort_order: 6,
      cpu: 28.9,
      load_avg: '0.41 0.36 0.33',
      net_in_speed: 2_050_000,
      net_out_speed: 3_420_000,
      net_rx: 380_000_000_000,
      net_tx: 410_000_000_000,
      net_rx_monthly: 95_000_000_000,
      net_tx_monthly: 140_000_000_000,
      processes: 118,
      tcp_conn: 54,
      udp_conn: 11,
      ping_ct: 44,
      ping_cu: 39,
      ping_cm: 58,
      ping_bd: 42,
      ping_node_1: false,
      ping_node_2: false,
      ping_node_3: false,
      ping_node_4: false,
      loss_ct: 0,
      loss_cu: 0,
      loss_cm: 0,
      loss_bd: 0,
      loss_node_1: false,
      loss_node_2: false,
      loss_node_3: false,
      loss_node_4: false,
      ...makeLatencyWindow(44, 39, 58, 42),
      ram_total: 4096,
      ram_used: 2048,
      swap_total: 1024,
      swap_used: 64,
      disk_total: 81920,
      disk_used: 28672,
      cpu_cores: 4,
      cpu_info: 'ARM Neoverse-N1',
      gpu_info: [],
      arch: 'aarch64',
      os: 'Ubuntu 22.04 LTS',
      kernel_version: '5.15.0-124-generic',
      region: 'KR',
      ip_v4: '1',
      ip_v6: '1',
      boot_time: String(now - 230 * day),
      agent_version: '1.4.2',
      last_updated: now - 2000,
      timestamp: now - 2000
    },
    {
      id: 'tw-tpe-07',
      name: 'TW-Taipei-07',
      server_group: 'Asia',
      tags: 'HiNet,家宽',
      price: '18.00',
      billing_cycle: 'month',
      auto_renewal: '1',
      currency: '$',
      expire_date: new Date(now + 12 * day).toISOString().slice(0, 10),
      traffic_limit: '2TB',
      traffic_calc_type: 'total',
      reset_day: 1,
      report_interval: 60,
      wss_report_interval: 2,
      is_hidden: '0',
      sort_order: 7,
      cpu: 11.5,
      load_avg: '0.18 0.21 0.19',
      net_in_speed: 1_240_000,
      net_out_speed: 2_680_000,
      net_rx: 512_000_000_000,
      net_tx: 620_000_000_000,
      net_rx_monthly: 210_000_000_000,
      net_tx_monthly: 320_000_000_000,
      processes: 89,
      tcp_conn: 34,
      udp_conn: 9,
      ping_ct: 38,
      ping_cu: 46,
      ping_cm: 52,
      ping_bd: 34,
      ping_node_1: false,
      ping_node_2: false,
      ping_node_3: false,
      ping_node_4: false,
      loss_ct: 0,
      loss_cu: 0,
      loss_cm: 0,
      loss_bd: 0,
      loss_node_1: false,
      loss_node_2: false,
      loss_node_3: false,
      loss_node_4: false,
      ...makeLatencyWindow(38, 46, 52, 34, { count: 14 }),
      ram_total: 4096,
      ram_used: 1210,
      swap_total: 1024,
      swap_used: 0,
      disk_total: 51200,
      disk_used: 15360,
      cpu_cores: 2,
      cpu_info: 'Intel Xeon E5-2680 v4',
      gpu_info: [],
      arch: 'x86_64',
      os: 'Rocky Linux 9',
      kernel_version: '5.14.0-427.el9.x86_64',
      region: 'TW',
      ip_v4: '1',
      ip_v6: '1',
      boot_time: String(now - 54 * day),
      agent_version: '1.4.2',
      last_updated: now - 5000,
      timestamp: now - 5000
    },
    {
      id: 'uk-lon-08',
      name: 'UK-London-08',
      server_group: 'Europe',
      tags: 'Standby',
      price: '24.00',
      billing_cycle: 'year',
      auto_renewal: '0',
      currency: '£',
      expire_date: new Date(now + 240 * day).toISOString().slice(0, 10),
      traffic_limit: '1TB',
      traffic_calc_type: 'total',
      reset_day: 1,
      report_interval: 60,
      wss_report_interval: 2,
      is_hidden: '0',
      sort_order: 8,
      cpu: 0,
      load_avg: '0.00 0.00 0.00',
      net_in_speed: 0,
      net_out_speed: 0,
      net_rx: 42_000_000_000,
      net_tx: 38_000_000_000,
      net_rx_monthly: 12_000_000_000,
      net_tx_monthly: 11_000_000_000,
      processes: 0,
      tcp_conn: 0,
      udp_conn: 0,
      ping_ct: null,
      ping_cu: null,
      ping_cm: null,
      ping_bd: null,
      ping_node_1: false,
      ping_node_2: false,
      ping_node_3: false,
      ping_node_4: false,
      loss_ct: 100,
      loss_cu: 100,
      loss_cm: 100,
      loss_bd: 100,
      loss_node_1: false,
      loss_node_2: false,
      loss_node_3: false,
      loss_node_4: false,
      ping: [],
      loss: [],
      ram_total: 2048,
      ram_used: 0,
      swap_total: 1024,
      swap_used: 0,
      disk_total: 30720,
      disk_used: 8192,
      cpu_cores: 1,
      cpu_info: 'Intel Xeon E-2288G',
      gpu_info: [],
      arch: 'x86_64',
      os: 'Windows Server 2022',
      kernel_version: '10.0.20348',
      region: 'GB',
      ip_v4: '1',
      ip_v6: '0',
      boot_time: '',
      agent_version: '1.4.0',
      last_updated: now - 18 * 60 * 1000,
      timestamp: now - 18 * 60 * 1000
    }
  ]

  function computeStats() {
    const tNow = Date.now()
    let online = 0
    let globalSpeedIn = 0
    let globalSpeedOut = 0
    let globalNetRx = 0
    let globalNetTx = 0
    const regionStats = {}
    for (const s of servers) {
      regionStats[s.region] = (regionStats[s.region] || 0) + 1
      globalNetRx += s.net_rx
      globalNetTx += s.net_tx
      if (tNow - s.last_updated < 300000) {
        online++
        globalSpeedIn += s.net_in_speed
        globalSpeedOut += s.net_out_speed
      }
    }
    return {
      stats: {
        total: servers.length,
        online,
        offline: servers.length - online,
        globalSpeedIn,
        globalSpeedOut,
        globalNetRx,
        globalNetTx
      },
      regionStats
    }
  }

  function makeHistory(server, hours) {
    const points = hours <= 0.5 ? 30 : 60
    const spanMs = hours * 3600 * 1000
    const end = Date.now()
    const rows = []
    for (let i = points - 1; i >= 0; i--) {
      const ts = Math.round(end - (i / Math.max(1, points - 1)) * spanMs)
      const wave = Math.sin(i * 0.45) * 0.5 + Math.cos(i * 0.22) * 0.5
      const isTimeout = server.ping_cu === null && i % 9 === 0
      const row = {
        timestamp: ts,
        cpu: Number(Math.max(1, Math.min(98, server.cpu + wave * 12)).toFixed(1)),
        ram_used: Math.round(Math.max(64, Math.min(server.ram_total * 0.96, server.ram_used + wave * 180))),
        net_in_speed: Math.round(Math.max(0, server.net_in_speed * (0.8 + wave * 0.25))),
        net_out_speed: Math.round(Math.max(0, server.net_out_speed * (0.8 + wave * 0.22))),
        ping_ct: server.ping_ct === false ? false : server.ping_ct === null ? null : Math.max(0, Math.round(server.ping_ct + wave * 6)),
        ping_cu: server.ping_cu === false ? false : isTimeout || server.ping_cu === null ? null : Math.max(0, Math.round(server.ping_cu + wave * 7)),
        ping_cm: server.ping_cm === false ? false : server.ping_cm === null ? null : Math.max(0, Math.round(server.ping_cm + wave * 8)),
        ping_bd: server.ping_bd === false ? false : server.ping_bd === null ? null : Math.max(0, Math.round(server.ping_bd + wave * 5)),
        loss_ct: server.loss_ct === false ? false : server.ping_ct === null ? 100 : 0,
        loss_cu: server.loss_cu === false ? false : isTimeout || server.ping_cu === null ? 100 : 0,
        loss_cm: server.loss_cm === false ? false : server.ping_cm === null ? 100 : (i === 12 ? 2.5 : 0),
        loss_bd: server.loss_bd === false ? false : server.ping_bd === null ? 100 : 0,
        ping_node_1: server.ping_node_1 === false ? false : server.ping_node_1 === null ? null : Math.max(0, Math.round(server.ping_node_1 + wave * 4)),
        ping_node_2: server.ping_node_2 === false ? false : server.ping_node_2 === null ? null : Math.max(0, Math.round(server.ping_node_2 + wave * 5)),
        ping_node_3: server.ping_node_3 === false ? false : server.ping_node_3 === null ? null : Math.max(0, Math.round(server.ping_node_3 + wave * 4)),
        ping_node_4: server.ping_node_4 === false ? false : server.ping_node_4 === null ? null : Math.max(0, Math.round(server.ping_node_4 + wave * 5)),
        loss_node_1: server.loss_node_1 === false ? false : server.ping_node_1 === null ? 100 : 0,
        loss_node_2: server.loss_node_2 === false ? false : server.ping_node_2 === null ? 100 : 0,
        loss_node_3: server.loss_node_3 === false ? false : server.ping_node_3 === null ? 100 : 0,
        loss_node_4: server.loss_node_4 === false ? false : server.ping_node_4 === null ? 100 : 0
      }
      if (server.disk) {
        row.disk = {
          read_bps: Math.round(Math.max(0, server.disk.read_bps * (0.85 + wave * 0.3))),
          write_bps: Math.round(Math.max(0, server.disk.write_bps * (0.85 + wave * 0.28))),
          read_iops: Math.round(Math.max(0, server.disk.read_iops + wave * 8)),
          write_iops: Math.round(Math.max(0, server.disk.write_iops + wave * 12)),
          await_ms: Number(Math.max(0.2, server.disk.await_ms + wave * 0.8).toFixed(1)),
          util: Number(Math.max(0.5, Math.min(95, server.disk.util + wave * 6)).toFixed(1))
        }
      }
      if (Array.isArray(server.gpu_info) && server.gpu_info.length > 0) {
        row.gpu_info = JSON.stringify(
          server.gpu_info.map((g) => ({
            ...g,
            info: Number(Math.max(1, Math.min(99, g.info + wave * 10)).toFixed(1))
          }))
        )
      }
      rows.push(row)
    }
    return rows
  }

  return {
    servers,
    getThemeOptions: () => themeOptions,
    setThemeOptions: (next) => {
      themeOptions = { ...next }
      return themeOptions
    },
    computeStats,
    makeHistory
  }
}

function sendJson(res, status, data) {
  const body = JSON.stringify(data)
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.end(body)
}

function encodeWsText(text) {
  const payload = Buffer.from(text, 'utf8')
  let header
  if (payload.length < 126) {
    header = Buffer.alloc(2)
    header[0] = 0x81
    header[1] = payload.length
  } else if (payload.length < 65536) {
    header = Buffer.alloc(4)
    header[0] = 0x81
    header[1] = 126
    header.writeUInt16BE(payload.length, 2)
  } else {
    header = Buffer.alloc(10)
    header[0] = 0x81
    header[1] = 127
    header.writeBigUInt64BE(BigInt(payload.length), 2)
  }
  return Buffer.concat([header, payload])
}

function decodeWsFrames(buffer) {
  const messages = []
  let offset = 0
  while (offset + 2 <= buffer.length) {
    const b1 = buffer[offset]
    const b2 = buffer[offset + 1]
    const opcode = b1 & 0x0f
    const masked = (b2 & 0x80) !== 0
    let len = b2 & 0x7f
    let cursor = offset + 2
    if (len === 126) {
      if (cursor + 2 > buffer.length) break
      len = buffer.readUInt16BE(cursor)
      cursor += 2
    } else if (len === 127) {
      if (cursor + 8 > buffer.length) break
      len = Number(buffer.readBigUInt64BE(cursor))
      cursor += 8
    }
    const maskLen = masked ? 4 : 0
    if (cursor + maskLen + len > buffer.length) break
    const maskKey = masked ? buffer.subarray(cursor, cursor + 4) : null
    cursor += maskLen
    const payload = Buffer.from(buffer.subarray(cursor, cursor + len))
    if (maskKey) {
      for (let i = 0; i < payload.length; i++) payload[i] ^= maskKey[i % 4]
    }
    messages.push({ opcode, text: payload.toString('utf8') })
    offset = cursor + len
  }
  return { messages, remaining: buffer.subarray(offset) }
}

function makeFlagSvg(code) {
  const upper = String(code || '').toUpperCase().slice(0, 2)
  const flags = {
    JP: '<rect width="28" height="20" fill="#fff"/><circle cx="14" cy="10" r="5.4" fill="#bc002d"/>',
    CN: '<rect width="28" height="20" fill="#de2910"/><polygon points="5.2,3.4 6.1,6.1 8.9,6.1 6.6,7.7 7.5,10.4 5.2,8.8 2.9,10.4 3.8,7.7 1.5,6.1 4.3,6.1" fill="#ffde00"/><circle cx="10.4" cy="3.2" r="0.8" fill="#ffde00"/><circle cx="12.2" cy="5.0" r="0.8" fill="#ffde00"/><circle cx="12.2" cy="7.6" r="0.8" fill="#ffde00"/><circle cx="10.4" cy="9.4" r="0.8" fill="#ffde00"/>',
    HK: '<rect width="28" height="20" fill="#de2910"/><g transform="translate(14 10)" fill="#fff"><ellipse rx="1.6" ry="3.8" transform="rotate(0) translate(0 -3)"/><ellipse rx="1.6" ry="3.8" transform="rotate(72) translate(0 -3)"/><ellipse rx="1.6" ry="3.8" transform="rotate(144) translate(0 -3)"/><ellipse rx="1.6" ry="3.8" transform="rotate(216) translate(0 -3)"/><ellipse rx="1.6" ry="3.8" transform="rotate(288) translate(0 -3)"/></g><circle cx="14" cy="10" r="1.4" fill="#de2910"/>',
    SG: '<rect width="28" height="10" fill="#ef3340"/><rect y="10" width="28" height="10" fill="#fff"/><circle cx="7.4" cy="5" r="3.4" fill="#fff"/><circle cx="8.7" cy="5" r="2.9" fill="#ef3340"/><circle cx="10.8" cy="3.8" r="0.6" fill="#fff"/><circle cx="12.3" cy="5.1" r="0.6" fill="#fff"/><circle cx="11.6" cy="6.8" r="0.6" fill="#fff"/><circle cx="9.9" cy="6.8" r="0.6" fill="#fff"/><circle cx="9.3" cy="5.1" r="0.6" fill="#fff"/>',
    US: '<rect width="28" height="20" fill="#fff"/><g fill="#b22234"><rect width="28" height="1.54"/><rect y="3.08" width="28" height="1.54"/><rect y="6.16" width="28" height="1.54"/><rect y="9.24" width="28" height="1.54"/><rect y="12.32" width="28" height="1.54"/><rect y="15.4" width="28" height="1.54"/><rect y="18.46" width="28" height="1.54"/></g><rect width="12" height="10.78" fill="#3c3b6e"/><g fill="#fff"><circle cx="2.2" cy="2.1" r="0.55"/><circle cx="4.8" cy="2.1" r="0.55"/><circle cx="7.4" cy="2.1" r="0.55"/><circle cx="10" cy="2.1" r="0.55"/><circle cx="3.5" cy="4.1" r="0.55"/><circle cx="6.1" cy="4.1" r="0.55"/><circle cx="8.7" cy="4.1" r="0.55"/><circle cx="2.2" cy="6.1" r="0.55"/><circle cx="4.8" cy="6.1" r="0.55"/><circle cx="7.4" cy="6.1" r="0.55"/><circle cx="10" cy="6.1" r="0.55"/><circle cx="3.5" cy="8.1" r="0.55"/><circle cx="6.1" cy="8.1" r="0.55"/><circle cx="8.7" cy="8.1" r="0.55"/></g>',
    DE: '<rect width="28" height="6.67" fill="#111827"/><rect y="6.67" width="28" height="6.67" fill="#dd0000"/><rect y="13.34" width="28" height="6.66" fill="#ffce00"/>',
    KR: '<rect width="28" height="20" fill="#fff"/><path d="M9.6 10a4.4 4.4 0 0 1 8.8 0 2.2 2.2 0 0 1-4.4 0 2.2 2.2 0 0 0-4.4 0Z" fill="#cd2e3a"/><path d="M18.4 10a4.4 4.4 0 0 1-8.8 0 2.2 2.2 0 0 1 4.4 0 2.2 2.2 0 0 0 4.4 0Z" fill="#0047a0"/><g stroke="#111827" stroke-width="1.05"><line x1="4.4" y1="5.2" x2="7.4" y2="3.2"/><line x1="5.3" y1="6.5" x2="8.3" y2="4.5"/><line x1="20.6" y1="3.2" x2="23.6" y2="5.2"/><line x1="19.7" y1="4.5" x2="22.7" y2="6.5"/><line x1="4.4" y1="14.8" x2="7.4" y2="16.8"/><line x1="5.3" y1="13.5" x2="8.3" y2="15.5"/><line x1="20.6" y1="16.8" x2="23.6" y2="14.8"/><line x1="19.7" y1="15.5" x2="22.7" y2="13.5"/></g>',
    GB: '<rect width="28" height="20" fill="#012169"/><path d="M0 0L28 20M28 0L0 20" stroke="#fff" stroke-width="4"/><path d="M0 0L28 20M28 0L0 20" stroke="#c8102e" stroke-width="1.8"/><path d="M14 0V20M0 10H28" stroke="#fff" stroke-width="5.6"/><path d="M14 0V20M0 10H28" stroke="#c8102e" stroke-width="3.2"/>'
  }
  const body =
    flags[upper] ||
    '<rect width="28" height="20" fill="#e2e8f0"/><path d="M8 16V4h10l-2 4 2 4H10v4H8z" fill="#64748b"/>'
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 28 20">${body}</svg>`
}

function makeOsSvg(name) {
  const key = String(name || '').toLowerCase()
  let body = '<rect x="3.5" y="4.5" width="17" height="6.5" rx="1.6" fill="none" stroke="#64748b" stroke-width="1.8"/><rect x="3.5" y="13" width="17" height="6.5" rx="1.6" fill="none" stroke="#64748b" stroke-width="1.8"/><circle cx="7.2" cy="7.75" r="0.95" fill="#64748b"/><circle cx="7.2" cy="16.25" r="0.95" fill="#64748b"/>'
  if (key.includes('debian')) {
    body = '<path d="M13.6 17.6c-3.4.9-7-1.1-7.9-4.5-.8-3.1.9-6.4 3.9-7.4 2.5-.8 5.2.3 6.2 2.6.8 1.9-.1 4.1-2 4.9-1.4.6-3.1 0-3.7-1.4-.5-1.1 0-2.4 1.1-2.9.8-.3 1.7 0 2.1.8" fill="none" stroke="#d70a53" stroke-width="2.1" stroke-linecap="round"/><path d="M12.2 3.2c4.9 0 8.6 3.7 8.6 8.4 0 3.4-1.9 6.6-5.1 8.1" fill="none" stroke="#a80030" stroke-width="1.9" stroke-linecap="round"/>'
  } else if (key.includes('ubuntu')) {
    body = '<circle cx="12" cy="12" r="9.2" fill="#e95420"/><circle cx="12" cy="12" r="4.1" fill="none" stroke="#fff" stroke-width="1.7"/><circle cx="12" cy="6.2" r="1.4" fill="#fff"/><circle cx="7" cy="14.9" r="1.4" fill="#fff"/><circle cx="17" cy="14.9" r="1.4" fill="#fff"/>'
  } else if (key.includes('alpine')) {
    body = '<polygon points="12,2.8 20.2,7.4 20.2,16.6 12,21.2 3.8,16.6 3.8,7.4" fill="#0d597f"/><path d="M6.2 15.2l3.8-5.4 2.1 3 1.6-2.1 4.1 4.5H6.2z" fill="#fff"/>'
  } else if (key.includes('alma')) {
    body = '<g transform="translate(12 12) scale(0.92) translate(-12 -12)"><path d="M12 12L12 3.4C15.5 3.8 18.2 6.2 19 9.4Z" fill="#0069da"/><path d="M12 12L20.4 9.7C21 13.3 19.3 16.8 16.5 18.7Z" fill="#86da2f"/><path d="M12 12L15 20.1C11.4 21.1 7.6 19.9 5.5 17.2Z" fill="#ffcf26"/><path d="M12 12L4.2 14.9C3.4 11.4 4.8 7.8 7.7 5.5Z" fill="#ff4649"/><path d="M12 12L6.6 5.8C8.3 4.2 10.1 3.5 12 3.4Z" fill="#24c2ff"/></g>'
  } else if (key.includes('rocky')) {
    body = '<circle cx="12" cy="12" r="9.2" fill="#10b981"/><path d="M6.8 15.8L13.3 9.3l3.9 3.9-1.9 1.9-2-2-4.6 4.6a9 9 0 0 1-1.9-1.9z" fill="#fff"/>'
  } else if (key.includes('windows')) {
    body = '<path d="M4.2 6.2l6.6-1v6.2H4.2V6.2zm7.6-1.1L19.8 4v7.4h-8V5.1zm-7.6 7.5h6.6v6.2l-6.6-1v-5.2zm7.6 0h8V20l-8-1.1v-6.3z" fill="#0078d4"/>'
  } else if (key.includes('centos')) {
    body = '<polygon points="12,3 21,12 12,21 3,12" fill="#932279"/><rect x="7.6" y="7.6" width="3.9" height="3.9" fill="#efa724"/><rect x="12.5" y="7.6" width="3.9" height="3.9" fill="#262577"/><rect x="7.6" y="12.5" width="3.9" height="3.9" fill="#9ccd2a"/><rect x="12.5" y="12.5" width="3.9" height="3.9" fill="#fff"/>'
  } else if (key.includes('arch')) {
    body = '<path d="M12 3.2L4.6 20c2.1-1.6 4.1-2.6 5.9-3.1-.4-1.7.6-3.4 1.5-3.8.9.4 1.9 2.1 1.5 3.8 1.8.5 3.8 1.5 5.9 3.1L12 3.2z" fill="#1793d1"/>'
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">${body}</svg>`
}

export function createDevMockPlugin() {
  const store = createMockData()

  return {
    name: 'miouu-dev-mock',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const url = new URL(req.url || '/', 'http://localhost')

        if (url.pathname.startsWith('/flags/')) {
          const code = url.pathname.replace('/flags/', '').replace(/\.svg$/i, '')
          res.statusCode = 200
          res.setHeader('Content-Type', 'image/svg+xml')
          res.end(makeFlagSvg(code))
          return
        }

        if (url.pathname.startsWith('/os-icons/')) {
          const file = url.pathname.replace('/os-icons/', '')
          res.statusCode = 200
          res.setHeader('Content-Type', 'image/svg+xml')
          res.end(makeOsSvg(file))
          return
        }

        if (url.pathname === '/api/config' && req.method === 'GET') {
          sendJson(res, 200, {
            version: '2.8.7',
            last_workers_version: '2.8.7',
            last_agent_version: '1.4.2',
            is_public: true,
            authorization: true,
            turnstile_enabled: false,
            turnstile_login_enabled: false,
            turnstile_site_key: '',
            custom_ct_name: '电信',
            custom_cu_name: '联通',
            custom_cm_name: '移动',
            custom_bd_name: 'BGP',
            node_1_name: 'HKIX',
            node_2_name: 'SGIX',
            node_3_name: 'Node 3',
            node_4_name: 'Node 4',
            site_title: 'Miouu Status',
            preferred_theme: 'light',
            default_language: 'zh',
            theme_options: store.getThemeOptions(),
            verified: true,
            turnstile_verified: null,
            frontend_ws_timeout_minutes: 0,
            long_history_points: 120,
            latency_window: { points: 20, hours: 2 }
          })
          return
        }

        if (url.pathname === '/api/theme_options' && req.method === 'POST') {
          let raw = ''
          req.on('data', (chunk) => {
            raw += chunk
          })
          req.on('end', () => {
            try {
              const body = JSON.parse(raw || '{}')
              if (!body.theme_options || typeof body.theme_options !== 'object' || Array.isArray(body.theme_options)) {
                sendJson(res, 400, { error: 'invalidThemeOptionsFormat', code: 400 })
                return
              }
              const saved = store.setThemeOptions(body.theme_options)
              sendJson(res, 200, { success: true, theme_options: saved, message: 'updateSuccess' })
            } catch {
              sendJson(res, 400, { error: 'invalidJson', code: 400 })
            }
          })
          return
        }

        if (url.pathname === '/api/servers' && req.method === 'GET') {
          const { stats, regionStats } = store.computeStats()
          sendJson(res, 200, {
            servers: store.servers,
            stats,
            regionStats,
            sysConfig: {
              show_price: true,
              show_expire: true,
              show_tf: true,
              show_three_net_details: true
            }
          })
          return
        }

        if (url.pathname === '/api/server' && req.method === 'GET') {
          const id = url.searchParams.get('id')
          if (!id) {
            sendJson(res, 400, { error: 'Missing ID', code: 400 })
            return
          }
          const found = store.servers.find((s) => s.id === id)
          if (!found) {
            sendJson(res, 404, { error: 'Server not found', code: 404 })
            return
          }
          const { ping, loss, ...detail } = found
          sendJson(res, 200, {
            ...detail,
            gpu_info: JSON.stringify(detail.gpu_info || []),
            sysConfig: { long_history_points: 120 }
          })
          return
        }

        if (url.pathname === '/api/history/all' && req.method === 'GET') {
          const id = url.searchParams.get('id')
          const hours = Number(url.searchParams.get('hours') || 0.167)
          const found = store.servers.find((s) => s.id === id)
          if (!found) {
            sendJson(res, 404, { error: 'Server not found', code: 404 })
            return
          }
          sendJson(res, 200, store.makeHistory(found, Number.isFinite(hours) ? hours : 0.167))
          return
        }

        next()
      })

      if (!server.httpServer) return
      const clients = new Set()

      let tickCount = 0
      const probePairs = [
        ['ping_ct', 'loss_ct'],
        ['ping_cu', 'loss_cu'],
        ['ping_cm', 'loss_cm'],
        ['ping_bd', 'loss_bd'],
        ['ping_node_1', 'loss_node_1'],
        ['ping_node_2', 'loss_node_2'],
        ['ping_node_3', 'loss_node_3'],
        ['ping_node_4', 'loss_node_4']
      ]
      const tick = setInterval(() => {
        if (clients.size === 0) return
        tickCount++
        const includeReportFields = tickCount % 4 === 0
        const now = Date.now()
        const updates = store.servers
          .filter((s) => s.id !== 'uk-lon-08')
          .map((s) => {
            s.cpu = Number(Math.max(1, Math.min(96, s.cpu + (Math.random() - 0.5) * 6)).toFixed(1))
            s.ram_used = Math.round(Math.max(256, Math.min(s.ram_total * 0.94, s.ram_used + (Math.random() - 0.5) * 120)))
            s.net_in_speed = Math.round(Math.max(40_000, s.net_in_speed * (0.85 + Math.random() * 0.3)))
            s.net_out_speed = Math.round(Math.max(40_000, s.net_out_speed * (0.85 + Math.random() * 0.3)))
            s.last_updated = now
            s.timestamp = now
            const sampleData = {
              cpu: s.cpu,
              ram_total: s.ram_total,
              ram_used: s.ram_used,
              swap_total: s.swap_total,
              swap_used: s.swap_used,
              net_in_speed: s.net_in_speed,
              net_out_speed: s.net_out_speed
            }
            if (includeReportFields) {
              for (const [pingKey, lossKey] of probePairs) {
                if (s[pingKey] !== false && s[pingKey] !== undefined) {
                  if (s[pingKey] === null) {
                    sampleData[pingKey] = null
                    sampleData[lossKey] = s[lossKey] === false ? false : 100
                  } else {
                    s[pingKey] = Math.max(0, Math.round(s[pingKey] + (Math.random() - 0.5) * 4))
                    sampleData[pingKey] = s[pingKey]
                    sampleData[lossKey] = s[lossKey]
                  }
                }
              }
              if (s.disk) {
                s.disk = {
                  read_bps: Math.round(Math.max(10_000, s.disk.read_bps * (0.8 + Math.random() * 0.4))),
                  write_bps: Math.round(Math.max(10_000, s.disk.write_bps * (0.8 + Math.random() * 0.4))),
                  read_iops: Math.max(1, Math.round(s.disk.read_iops + (Math.random() - 0.5) * 6)),
                  write_iops: Math.max(1, Math.round(s.disk.write_iops + (Math.random() - 0.5) * 8)),
                  await_ms: Number(Math.max(0.2, s.disk.await_ms + (Math.random() - 0.5) * 0.4).toFixed(1)),
                  util: Number(Math.max(0.5, Math.min(98, s.disk.util + (Math.random() - 0.5) * 3)).toFixed(1))
                }
                sampleData.disk = { ...s.disk }
              }
              if (Array.isArray(s.gpu_info) && s.gpu_info.length > 0) {
                s.gpu_info = s.gpu_info.map((g) => ({
                  ...g,
                  info: Number(Math.max(1, Math.min(99, g.info + (Math.random() - 0.5) * 6)).toFixed(1))
                }))
                sampleData.gpu_info = s.gpu_info.map((g) => ({ ...g }))
              }
            }
            return {
              serverId: s.id,
              samples: [{ ts: now, data: sampleData }]
            }
          })

        for (const client of clients) {
          const filtered =
            client.scope === 'all'
              ? updates.filter((u) => client.ids.includes(u.serverId))
              : updates.filter((u) => u.serverId === client.scope)
          if (filtered.length === 0) continue
          try {
            client.socket.write(encodeWsText(JSON.stringify({ type: 'batchUpdate', ts: now, updates: filtered })))
          } catch {
            clients.delete(client)
          }
        }
      }, 1500)

      server.httpServer.once('close', () => clearInterval(tick))

      server.httpServer.on('upgrade', (req, socket) => {
        const url = new URL(req.url || '/', 'http://localhost')
        if (url.pathname !== '/api/ws') return
        const key = req.headers['sec-websocket-key']
        if (!key) return
        const accept = crypto.createHash('sha1').update(String(key) + WS_GUID).digest('base64')
        socket.write(
          [
            'HTTP/1.1 101 Switching Protocols',
            'Upgrade: websocket',
            'Connection: Upgrade',
            `Sec-WebSocket-Accept: ${accept}`,
            '',
            ''
          ].join('\r\n')
        )

        const scope = (url.searchParams.get('subscribe') || 'all').toLowerCase()
        const client = { socket, scope, ids: [] }
        clients.add(client)
        socket.write(encodeWsText(JSON.stringify({ type: 'hello', ts: Date.now(), subscribed: scope })))

        let buf = Buffer.alloc(0)
        socket.on('data', (chunk) => {
          buf = Buffer.concat([buf, chunk])
          const { messages, remaining } = decodeWsFrames(buf)
          buf = remaining
          for (const msg of messages) {
            if (msg.opcode === 0x08) {
              clients.delete(client)
              socket.end()
              return
            }
            if (msg.opcode !== 0x01) continue
            try {
              const parsed = JSON.parse(msg.text)
              if (parsed.type === 'subscribe' && Array.isArray(parsed.ids)) {
                client.ids = parsed.ids
                socket.write(
                  encodeWsText(
                    JSON.stringify({
                      type: 'subscribed',
                      ts: Date.now(),
                      subscribed: scope,
                      count: client.ids.length
                    })
                  )
                )
              } else if (parsed.type === 'ping') {
                socket.write(encodeWsText(JSON.stringify({ type: 'pong', ts: Date.now() })))
              }
            } catch {
              // ignore malformed mock frames
            }
          }
        })
        socket.on('close', () => clients.delete(client))
        socket.on('error', () => clients.delete(client))
      })
    }
  }
}
