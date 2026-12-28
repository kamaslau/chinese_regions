/**
 * 工具方法
 */
// External
import type Koa from 'koa'
import os from 'node:os'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

/**
 * Read the package metadata of this repository.
 *
 * `npm_package_name` / `npm_package_version` are only injected when the process
 * is started through a package-manager script, so the manifest is read directly
 * to keep the banner readable under `node src/app.ts` as well.
 */
const readPackageMeta = (): { name?: string; version?: string } => {
  try {
    const manifestPath = join(dirname(fileURLToPath(import.meta.url)), '..', 'package.json')

    return JSON.parse(readFileSync(manifestPath, 'utf8')) as { name?: string; version?: string }
  } catch {
    return {}
  }
}

interface LocalIP {
  address: string
  family: string
  internal: boolean
}

interface ClientRequest {
  headers: Record<string, string | string[] | undefined>
  connection: {
    remoteAddress?: string
    socket?: { remoteAddress?: string }
  }
  socket: { remoteAddress?: string }
}

/**
 * 获取本地IP地址
 *
 * @param internal
 * @param family
 *
 * @returns { array }
 */
const getLocalIP = (
  internal: boolean | undefined = undefined,
  family: string[] = ['IPv4', 'IPv6']
): LocalIP[] => {
  const result: LocalIP[] = []

  const interfaces = os.networkInterfaces()

  if (Object.keys(interfaces).length === 0) {
    return result
  }

  // 分别处理各网络接口分组
  for (const groupName in interfaces) {
    // console.log(interfaces[groupName])

    const group: os.NetworkInterfaceInfo[] = Array.isArray(interfaces[groupName]) ? (interfaces[groupName] ?? []) : []

    // 对各分组中的网络接口项进行处理
    for (let i = 0; i < group.length; i++) {
      const item = group[i]

      // 仅处理特定类型的接口
      if (
        family.includes(item.family) &&
        (typeof internal === 'boolean' ? internal === item.internal : true)
      ) {
        result.push({
          address: item.address,
          family: item.family,
          internal: item.internal
        })
      }
    }
  }

  return result
}

/**
 * 获取请求IP地址
 *
 * 优先取反向代理头，其次取连接层地址。
 *
 * @param req
 * @returns {string} IP地址
 */
const getClientIP = (req: ClientRequest): string => {
  const result = req.headers['x-forwarded-for'] ??
    req.headers['x-real-ip'] ??
    req.connection.remoteAddress ??
    req.socket.remoteAddress ??
    req.connection.socket?.remoteAddress ?? ''

  return typeof result === 'string' ? result : result.join(',')
}

/**
 * 输出程序初始化信息
 */
const consoleInit = (): void => {
  const meta = readPackageMeta()
  const packageName = process.env.npm_package_name ?? meta.name ?? 'unknown'
  const packageVersion = process.env.npm_package_version ?? meta.version ?? '0.0.0'

  console.log(
    '\x1b[32m%s\x1b[0m',
    '\n\n🟡 ============================',
    `\n\n🚀 Launching ${packageName} v${packageVersion}`,
    `\n\n✨ Node.js ${process.version} is started under ${process.env.NODE_ENV ?? 'development'}\n`
  )
}

/**
 * 输出业务启动信息
 */
const consoleStart = (): void => {
  const serverPort = process.env.PORT ?? 3000

  console.log(
    '\x1b[32m%s\x1b[0m', `\n👂 Koa.js now listening on ${serverPort} at:\n`
  )
  console.log(
    '\x1b[32m%s\x1b[33m',
    'Root    ', `http://localhost:${serverPort}`
  )

  // 输出本地IP
  const localIPs = getLocalIP(undefined, ['IPv4'])
  localIPs.forEach(item => {
    console.log(
      '\x1b[32m%s\x1b[33m',
      'Root    ', `http://${item.address as string}:${serverPort as string} (${item.internal === true ? 'local' : 'external'})`
    )
  })

  console.log(
    '\x1b[32m%s\x1b[0m', '🟢 ============================\n'
  )
}

const briefLog = async (ctx: Koa.Context, next: () => Promise<unknown>): Promise<void> => {
  const start: number = Date.now()
  if (ctx.url !== '/favicon.ico') await next()

  const duration: number = Date.now() - start
  const durationText: string = `${duration}ms`

  ctx.set('X-Response-Time', durationText)
  ctx.set('APP-Client-IP', getClientIP(ctx.req))

  console.log(`${ctx.ip} > ${ctx.method} ${ctx.url} - ${durationText}`)
}

export {
  getLocalIP,
  getClientIP,
  consoleInit,
  consoleStart,
  briefLog,
  readPackageMeta
}
