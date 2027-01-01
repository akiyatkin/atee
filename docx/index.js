import mammoth from 'mammoth';
import fs from 'node:fs/promises'
import nicked from '@atee/nicked'
import cproc from "@atee/cproc"


const dir = 'cache/docx/'
await fs.mkdir(dir, { recursive: true }).catch(e => null)

export const docx = {
	cache: (cache, src) => cache.relate(docx).once(src, () => cproc(docx, src, async () => {
		const cachename = nicked(src)
		const cachesrc = dir + cachename + '.html'
		const { mtime: mtimesrc } = await fs.stat(src).catch(e => false)
		if (!mtimesrc) return false
		const { mtime: mtimecache } = await fs.stat(cachesrc).catch(e => false)
		if (mtimesrc <= mtimecache) return cachesrc
		let firstimage = false
		const res = await mammoth.convertToHtml({path: src},{
			convertImage: mammoth.images.imgElement(image => {
				if (!firstimage) firstimage = image
				return image.read("base64").then(imageBuffer => {
					return {
						alt:"",
						style: "max-width:100%; height:auto; display:block",
						src: "data:" + image.contentType + ";base64," + imageBuffer
					}
				})
			})
		})
		const text = res.value
		if (res.messages.length) console.log('parse', src, res.messages)
		const srcimg = dir + cachename + '.img'
		if (firstimage) await fs.writeFile(srcimg, await firstimage.read())
		else await fs.rm(srcimg, {force: true})
		await fs.writeFile(cachesrc, text)
		return cachesrc
	})),
	read: async (cache, src) => {
		const cachesrc = await docx.cache(cache, src)
		if (!cachesrc) return false
		const text = await fs.readFile(cachesrc, 'utf8')
		return text
	}
}
export default docx