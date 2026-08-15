#!/usr/bin/env node
/**
 * sync.mjs — Đồng bộ child theme giữa máy local và hosting datpro.vn qua FTP(S).
 *
 *   node tools/sync.mjs probe   Dò đường dẫn thư mục theme trên hosting
 *   node tools/sync.mjs pull    Tải toàn bộ theme từ host về máy (chạy 1 lần đầu tiên)
 *   node tools/sync.mjs push    Đẩy các file đã thay đổi lên host
 *   node tools/sync.mjs watch   Theo dõi & tự động đẩy lên ngay khi lưu file
 *
 * Cờ bổ sung: --dry (chỉ in ra, không ghi gì lên host), --all (push tất cả, bỏ qua hash)
 *
 * An toàn: trước khi ghi đè bất kỳ file nào trên host, bản cũ được tải về .backups/<thời-gian>/
 */

import { Client } from 'basic-ftp'
import chokidar from 'chokidar'
import path from 'node:path'
import fs from 'node:fs'
import fsp from 'node:fs/promises'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const STATE_FILE = path.join(ROOT, '.sync-state.json')

/* ---------------------------------------------------------- cấu hình --- */

function loadEnv() {
  const file = path.join(ROOT, '.env')
  if (!fs.existsSync(file)) {
    die(
      'Chưa có file .env.\n' +
        '  Chạy:  cp .env.example .env   rồi điền thông tin FTP vào đó.'
    )
  }
  const env = {}
  for (const raw of fs.readFileSync(file, 'utf8').split('\n')) {
    const line = raw.trim()
    if (!line || line.startsWith('#')) continue
    const i = line.indexOf('=')
    if (i === -1) continue
    env[line.slice(0, i).trim()] = line
      .slice(i + 1)
      .trim()
      .replace(/^["']|["']$/g, '')
  }
  for (const key of ['FTP_HOST', 'FTP_USER', 'FTP_PASS']) {
    if (!env[key]) die(`Thiếu ${key} trong file .env`)
  }
  return {
    host: env.FTP_HOST,
    port: Number(env.FTP_PORT || 21),
    user: env.FTP_USER,
    password: env.FTP_PASS,
    secure: String(env.FTP_SECURE || 'true') !== 'false',
    remoteDir: (env.REMOTE_THEME_PATH || '').replace(/\/+$/, ''),
    localDir: path.resolve(ROOT, env.LOCAL_THEME_DIR || 'themes/bac-tom'),
  }
}

/* Chỉ đồng bộ các loại file thuộc về theme. */
const ALLOWED_EXT = new Set([
  '.php', '.css', '.scss', '.js', '.json', '.txt', '.mo', '.po', '.pot',
  '.png', '.jpg', '.jpeg', '.gif', '.svg', '.webp', '.ico', '.woff', '.woff2', '.ttf', '.eot',
])
const IGNORE_RE = /(^|\/)(\.git|\.DS_Store|node_modules|\.idea|\.vscode|\.backups)(\/|$)/

const included = (rel) =>
  !IGNORE_RE.test(rel) && ALLOWED_EXT.has(path.extname(rel).toLowerCase())

/* ------------------------------------------------------------- tiện ích --- */

const C = { r: '\x1b[0m', dim: '\x1b[2m', red: '\x1b[31m', grn: '\x1b[32m', yel: '\x1b[33m', cyan: '\x1b[36m' }
const log = (...a) => console.log(...a)
const ok = (m) => log(`${C.grn}✓${C.r} ${m}`)
const warn = (m) => log(`${C.yel}!${C.r} ${m}`)
function die(m) {
  console.error(`${C.red}✗ ${m}${C.r}`)
  process.exit(1)
}

const sha = (buf) => crypto.createHash('sha1').update(buf).digest('hex')
const posix = (p) => p.split(path.sep).join('/')

/** Đóng dấu thời gian theo giờ VN cho thư mục backup. */
function stamp() {
  const d = new Date(Date.now() + 7 * 3600 * 1000).toISOString()
  return d.slice(0, 19).replace('T', '_').replace(/:/g, '-')
}

async function walk(dir, base = dir, out = []) {
  let entries
  try {
    entries = await fsp.readdir(dir, { withFileTypes: true })
  } catch {
    return out
  }
  for (const e of entries) {
    const full = path.join(dir, e.name)
    const rel = posix(path.relative(base, full))
    if (IGNORE_RE.test(rel)) continue
    if (e.isDirectory()) await walk(full, base, out)
    else if (included(rel)) out.push(rel)
  }
  return out
}

const readState = () => {
  try {
    return JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'))
  } catch {
    return {}
  }
}
const writeState = (s) => fs.writeFileSync(STATE_FILE, JSON.stringify(s, null, 2))

/* --------------------------------------------------------------- FTP --- */

async function connect(cfg, verbose = false) {
  const client = new Client(30_000)
  client.ftp.verbose = verbose
  try {
    await client.access({
      host: cfg.host,
      port: cfg.port,
      user: cfg.user,
      password: cfg.password,
      secure: cfg.secure,
      secureOptions: { rejectUnauthorized: false },
    })
  } catch (err) {
    if (cfg.secure) {
      warn('Không bật được FTPS, thử lại bằng FTP thường (không mã hoá)...')
      await client.access({
        host: cfg.host,
        port: cfg.port,
        user: cfg.user,
        password: cfg.password,
        secure: false,
      })
      warn('Đang dùng FTP KHÔNG mã hoá — nên hỏi hosting bật FTPS hoặc SFTP.')
    } else {
      throw err
    }
  }
  return client
}

/** Tạo cây thư mục cha trên host cho một file. */
async function ensureRemoteDir(client, remoteDir) {
  await client.ensureDir(remoteDir)
  await client.cd('/')
}

/* -------------------------------------------------------------- lệnh --- */

async function cmdProbe(cfg) {
  const client = await connect(cfg)
  try {
    ok(`Kết nối FTP thành công tới ${cfg.host}:${cfg.port}`)
    log(`${C.dim}Thư mục gốc khi đăng nhập: ${await client.pwd()}${C.r}\n`)

    const candidates = [
      cfg.remoteDir,
      '/public_html/wp-content/themes/bac-tom',
      '/www/wp-content/themes/bac-tom',
      '/httpdocs/wp-content/themes/bac-tom',
      '/htdocs/wp-content/themes/bac-tom',
      `/domains/${cfg.host.replace(/^www\./, '')}/public_html/wp-content/themes/bac-tom`,
      '/wp-content/themes/bac-tom',
    ].filter(Boolean)

    let found = null
    for (const p of candidates) {
      try {
        const list = await client.list(p)
        if (list.some((f) => f.name === 'style.css')) {
          ok(`Tìm thấy theme tại: ${C.cyan}${p}${C.r}  (${list.length} mục)`)
          found = found || p
        }
      } catch {
        log(`${C.dim}  không có: ${p}${C.r}`)
      }
    }

    if (found) {
      log(`\nĐặt dòng này trong .env:\n  ${C.cyan}REMOTE_THEME_PATH=${found}${C.r}`)
    } else {
      warn('Chưa dò ra. Danh sách thư mục gốc để bạn xem:')
      for (const f of await client.list('/')) log(`  ${f.isDirectory ? 'd' : '-'} ${f.name}`)
    }
  } finally {
    client.close()
  }
}

async function cmdPull(cfg) {
  if (!cfg.remoteDir) die('Thiếu REMOTE_THEME_PATH trong .env (chạy `npm run probe` để dò).')
  const client = await connect(cfg)
  try {
    await fsp.mkdir(cfg.localDir, { recursive: true })
    log(`Đang tải ${C.cyan}${cfg.remoteDir}${C.r} → ${C.cyan}${path.relative(ROOT, cfg.localDir)}${C.r} ...`)
    client.trackProgress((info) => {
      if (info.name) process.stdout.write(`\r${C.dim}  ↓ ${info.name.slice(-60)}${' '.repeat(10)}${C.r}`)
    })
    await client.downloadToDir(cfg.localDir, cfg.remoteDir)
    client.trackProgress()
    process.stdout.write('\r' + ' '.repeat(80) + '\r')

    // Ghi lại hash để lần push sau chỉ đẩy file thực sự đổi.
    const state = {}
    for (const rel of await walk(cfg.localDir)) {
      state[rel] = sha(await fsp.readFile(path.join(cfg.localDir, rel)))
    }
    writeState(state)
    ok(`Đã tải về ${Object.keys(state).length} file. Giờ có thể sửa code dưới máy.`)
  } finally {
    client.close()
  }
}

async function pushFiles(client, cfg, rels, { dry = false, backupDir = null } = {}) {
  for (const rel of rels) {
    const local = path.join(cfg.localDir, rel)
    const remote = `${cfg.remoteDir}/${rel}`
    if (dry) {
      log(`${C.dim}  [dry] sẽ đẩy ${rel}${C.r}`)
      continue
    }
    // Sao lưu bản đang chạy trên host trước khi ghi đè.
    if (backupDir) {
      const dest = path.join(backupDir, rel)
      try {
        await fsp.mkdir(path.dirname(dest), { recursive: true })
        await client.downloadTo(dest, remote)
      } catch {
        await fsp.rm(dest, { force: true }) // file mới, chưa tồn tại trên host
      }
    }
    await ensureRemoteDir(client, path.posix.dirname(remote))
    await client.uploadFrom(local, remote)
    ok(`đẩy lên  ${rel}`)
  }
}

async function cmdPush(cfg, { dry = false, all = false } = {}) {
  if (!cfg.remoteDir) die('Thiếu REMOTE_THEME_PATH trong .env (chạy `npm run probe` để dò).')
  const state = all ? {} : readState()
  const rels = await walk(cfg.localDir)
  const changed = []
  const next = { ...state }

  for (const rel of rels) {
    const h = sha(await fsp.readFile(path.join(cfg.localDir, rel)))
    if (state[rel] !== h) changed.push(rel)
    next[rel] = h
  }

  if (!changed.length) return ok('Không có gì thay đổi — host đã khớp với máy.')
  log(`${changed.length} file thay đổi:`)

  if (dry) return pushFiles(null, cfg, changed, { dry: true })

  const client = await connect(cfg)
  try {
    const backupDir = dry ? null : path.join(ROOT, '.backups', stamp())
    await pushFiles(client, cfg, changed, { dry, backupDir })
    if (!dry) {
      writeState(next)
      log(`${C.dim}Bản cũ đã lưu ở ${path.relative(ROOT, backupDir)}${C.r}`)
    }
  } finally {
    client.close()
  }
}

async function cmdWatch(cfg) {
  if (!cfg.remoteDir) die('Thiếu REMOTE_THEME_PATH trong .env (chạy `npm run probe` để dò).')
  await cmdPush(cfg) // đồng bộ phần lệch trước khi vào chế độ theo dõi

  log(`\n${C.cyan}Đang theo dõi${C.r} ${path.relative(ROOT, cfg.localDir)} — lưu file là tự động đẩy lên host.`)
  log(`${C.dim}Nhấn Ctrl+C để dừng.${C.r}\n`)

  const state = readState()
  const queue = new Set()
  let timer = null
  let busy = false

  async function flush() {
    if (busy || !queue.size) return
    busy = true
    const batch = [...queue]
    queue.clear()
    let client
    try {
      client = await connect(cfg)
      const backupDir = path.join(ROOT, '.backups', stamp())
      await pushFiles(client, cfg, batch, { backupDir })
      for (const rel of batch) {
        state[rel] = sha(await fsp.readFile(path.join(cfg.localDir, rel)))
      }
      writeState(state)
    } catch (err) {
      warn(`Đẩy lên thất bại: ${err.message} — sẽ thử lại ở lần lưu tiếp theo.`)
      for (const rel of batch) queue.add(rel)
    } finally {
      client?.close()
      busy = false
      if (queue.size) schedule()
    }
  }

  const schedule = () => {
    clearTimeout(timer)
    timer = setTimeout(flush, 400) // gộp nhiều lần lưu liên tiếp
  }

  chokidar
    .watch(cfg.localDir, { ignoreInitial: true, ignored: (p) => IGNORE_RE.test(posix(p)) })
    .on('all', (event, full) => {
      if (!['add', 'change'].includes(event)) return
      const rel = posix(path.relative(cfg.localDir, full))
      if (!included(rel)) return
      queue.add(rel)
      schedule()
    })
}

/* ---------------------------------------------------------------- CLI --- */

const [cmd, ...flags] = process.argv.slice(2)
const cfg = loadEnv()
const opts = { dry: flags.includes('--dry'), all: flags.includes('--all') }

try {
  if (cmd === 'probe') await cmdProbe(cfg)
  else if (cmd === 'pull') await cmdPull(cfg)
  else if (cmd === 'push') await cmdPush(cfg, opts)
  else if (cmd === 'watch') await cmdWatch(cfg)
  else die('Dùng: node tools/sync.mjs <probe|pull|push|watch> [--dry] [--all]')
} catch (err) {
  die(err.message)
}
