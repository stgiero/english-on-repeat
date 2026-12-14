import { createHash } from 'node:crypto'
import { readFile, readdir, writeFile } from 'node:fs/promises'
import { join, relative, sep } from 'node:path'
import type { Plugin } from 'vite'

const workerFile = 'service-worker.js'

export function offlineBuild(): Plugin {
  return {
    name: 'english-on-repeat-offline',
    apply: 'build',
    transformIndexHtml() {
      return [{
        tag: 'script',
        injectTo: 'body',
        children: `
          if ('serviceWorker' in navigator) {
            navigator.serviceWorker.register('./${workerFile}', { updateViaCache: 'none' })
              .catch(error => console.warn('Офлайн-режим недоступен:', error));
          }
        `,
      }]
    },
    async writeBundle({ dir }) {
      if (!dir) throw new Error('Для офлайн-сборки нужен каталог вывода Vite.')
      const entries = await readdir(dir, { recursive: true, withFileTypes: true })
      const files = entries
        .filter(entry => entry.isFile())
        .map(entry => relative(dir, join(entry.parentPath, entry.name)))
        .filter(path => path !== workerFile)
        .sort()
      if (!files.includes('index.html')) throw new Error('Не найден index.html для офлайн-кэша.')

      const worker = await readFile(new URL('./offline-worker.js', import.meta.url), 'utf8')
      const hash = createHash('sha256').update(worker)
      for (const path of files) {
        const contents = await readFile(join(dir, path))
        hash.update(path).update('\0').update(createHash('sha256').update(contents).digest())
      }
      const paths = files.map(path => path.split(sep).map(encodeURIComponent).join('/'))
      const config = JSON.stringify({ version: hash.digest('hex').slice(0, 20), paths })
      await writeFile(join(dir, workerFile), `const offlineBuild = ${config};\n${worker}`)
    },
  }
}
