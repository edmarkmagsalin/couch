import { useEffect, useRef, useState } from 'react'
import type { ChangeEvent, DragEvent, FormEvent, SyntheticEvent } from 'react'
import { Video, VideoPlayer, VideoSkin } from '@videojs/react/video'
import '@videojs/react/video/skin.css'
import { FFmpeg, FFFSType } from '@ffmpeg/ffmpeg'
import coreURL from '@ffmpeg/core?url'
import wasmURL from '@ffmpeg/core/wasm?url'
import {
  chooseVideoFile,
  deleteSavedMedia,
  getDroppedVideoHandle,
  readSavedMedia,
  saveMedia,
  supportsVideoFilePicker,
  type PersistedMedia,
  type VideoFileHandle,
} from './mediaPersistence'
import couchLogo from './assets/couch.svg'
import './App.css'

type MediaSource = {
  src: string
  title: string
  kind: 'file' | 'link'
  handle?: VideoFileHandle
  fileSize?: number
  fileLastModified?: number
}

type SubtitleTrack = {
  src: string
  label: string
  blob: Blob
}

function parseVttTimestamp(value: string): number {
  const [hours, minutes, secondsAndMs] = value.split(':')
  const [seconds, milliseconds = '0'] = secondsAndMs.split('.')
  return (((Number(hours) * 60 + Number(minutes)) * 60 + Number(seconds)) * 1000) + Number(milliseconds.padEnd(3, '0'))
}

function formatVttTimestamp(valueMs: number): string {
  const totalMs = Math.max(0, Math.round(valueMs))
  const hours = Math.floor(totalMs / 3_600_000)
  const minutes = Math.floor((totalMs % 3_600_000) / 60_000)
  const seconds = Math.floor((totalMs % 60_000) / 1000)
  const milliseconds = totalMs % 1000
  return [hours, minutes, seconds]
    .map((part) => String(part).padStart(2, '0'))
    .join(':') + `.${String(milliseconds).padStart(3, '0')}`
}

function applySubtitleOffset(vttText: string, offsetSeconds: number): string {
  if (offsetSeconds === 0) return vttText

  const offsetMs = offsetSeconds * 1000
  return vttText.replace(
    /(\d{2}:\d{2}:\d{2}\.\d{3})\s*-->\s*(\d{2}:\d{2}:\d{2}\.\d{3})([^\n]*)/g,
    (_match, startTime, endTime, trailing) => {
      const adjustedStart = formatVttTimestamp(parseVttTimestamp(startTime) + offsetMs)
      const adjustedEnd = formatVttTimestamp(parseVttTimestamp(endTime) + offsetMs)
      return `${adjustedStart} --> ${adjustedEnd}${trailing}`
    },
  )
}

function createSubtitleTrackFromVtt(vttText: string, label: string, offsetSeconds = 0): SubtitleTrack {
  return createSubtitleTrack(new Blob([applySubtitleOffset(vttText, offsetSeconds)], { type: 'text/vtt' }), label)
}

const videoFileExtension = /\.(mp4|webm|ogg|ogv|mov|m4v|mkv|avi)$/i
const videoVolumeStorageKey = 'couch-video-volume'
const videoMutedStorageKey = 'couch-video-muted'
const initialUrlParam = new URLSearchParams(window.location.search).get('url')?.trim() || null

function getStoredVideoVolume(): number | null {
  try {
    const rawValue = window.localStorage.getItem(videoVolumeStorageKey)
    if (rawValue === null) return null
    const value = Number(rawValue)
    if (!Number.isFinite(value)) return null
    return Math.min(1, Math.max(0, value))
  } catch {
    return null
  }
}

function setStoredVideoVolume(volume: number) {
  try {
    window.localStorage.setItem(videoVolumeStorageKey, String(Math.min(1, Math.max(0, volume))))
  } catch {
    // Ignore storage failures so playback keeps working when localStorage is unavailable.
  }
}

function getStoredVideoMuted(): boolean | null {
  try {
    const rawValue = window.localStorage.getItem(videoMutedStorageKey)
    if (rawValue === null) return null
    return rawValue === 'true'
  } catch {
    return null
  }
}

function setStoredVideoMuted(muted: boolean) {
  try {
    window.localStorage.setItem(videoMutedStorageKey, String(muted))
  } catch {
    // Ignore storage failures so playback keeps working when localStorage is unavailable.
  }
}

function createSubtitleTrack(blob: Blob, label: string): SubtitleTrack {
  return {
    src: URL.createObjectURL(blob),
    label,
    blob,
  }
}

function isVideoFile(file: File) {
  return file.type.startsWith('video/') || videoFileExtension.test(file.name)
}

function isSubtitleFile(file: File) {
  const name = file.name.toLowerCase()
  return name.endsWith('.srt')
}

function convertSrtToVtt(srt: string) {
  const normalizedSrt = srt.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').trim()
  const cuePattern = /^\d{2}:\d{2}:\d{2},\d{3}\s+-->\s+\d{2}:\d{2}:\d{2},\d{3}(?:\s+.*)?$/gm
  const timestampPattern = /\d{2}:\d{2}:\d{2},\d{3}/g

  if (!cuePattern.test(normalizedSrt)) {
    throw new Error('This SRT file contains no valid subtitle cues.')
  }

  return `WEBVTT\n\n${normalizedSrt.replace(timestampPattern, (timestamp) => timestamp.replace(',', '.'))}\n`
}

function App() {
  const [media, setMedia] = useState<MediaSource | null>(null)
  const [subtitle, setSubtitle] = useState<SubtitleTrack | null>(null)
  const [subtitleSourceText, setSubtitleSourceText] = useState<string | null>(null)
  const [subtitleOffsetSeconds, setSubtitleOffsetSeconds] = useState(0)
  const [url, setUrl] = useState('')
  const [urlError, setUrlError] = useState('')
  const [playerError, setPlayerError] = useState('')
  const [playerNotice, setPlayerNotice] = useState('')
  const [subtitleError, setSubtitleError] = useState('')
  const [autoplayBlocked, setAutoplayBlocked] = useState(false)
  const [isDragging, setIsDragging] = useState(false)
  const [isNavOpen, setIsNavOpen] = useState(false)
  const [pendingRestore, setPendingRestore] = useState<PersistedMedia | null>(null)
  const [persistenceReady, setPersistenceReady] = useState(initialUrlParam === null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const subtitleInputRef = useRef<HTMLInputElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const autoplayAttemptedFor = useRef<string | null>(null)
  const ffmpegRef = useRef<FFmpeg | null>(null)
  const subtitleExtractionId = useRef(0)
  const remoteSubtitleRequest = useRef<AbortController | null>(null)
  const restoreCancelled = useRef(false)

  useEffect(() => {
    if (media?.kind === 'file') {
      return () => URL.revokeObjectURL(media.src)
    }
  }, [media])

  useEffect(() => () => {
    subtitleExtractionId.current += 1
    ffmpegRef.current?.terminate()
    ffmpegRef.current = null
    remoteSubtitleRequest.current?.abort()
  }, [])

  useEffect(() => {
    if (subtitle) return () => URL.revokeObjectURL(subtitle.src)
  }, [subtitle])

  useEffect(() => {
    if (initialUrlParam) loadRemoteUrl(initialUrlParam)
  }, [])

  useEffect(() => {
    let cancelled = false
    if (initialUrlParam) {
      return () => { cancelled = true }
    }

    void readSavedMedia()
      .then(async (saved) => {
        if (!saved || cancelled || restoreCancelled.current) return
        if (saved.kind === 'link') {
          setMedia({ src: saved.src, title: saved.title, kind: 'link' })
          setUrl(saved.src)
          setSubtitle(saved.subtitle ? createSubtitleTrack(saved.subtitle.blob, saved.subtitle.label) : null)
          if (!saved.subtitle) void findRemoteSubtitle(saved.src)
          return
        }

        setPendingRestore(saved)
        const permission = saved.handle
          ? await saved.handle.queryPermission?.({ mode: 'read' })
          : undefined
        if (cancelled || restoreCancelled.current) return
        if (permission === 'granted' && saved.handle) {
          const file = await saved.handle.getFile()
          if (cancelled || restoreCancelled.current) return
          const subtitleMatchesFile =
            file.size === saved.size && file.lastModified === saved.lastModified
          setMedia({
            src: URL.createObjectURL(file),
            title: file.name,
            kind: 'file',
            handle: saved.handle,
            fileSize: file.size,
            fileLastModified: file.lastModified,
          })
          setSubtitle(
            subtitleMatchesFile && saved.subtitle
              ? createSubtitleTrack(saved.subtitle.blob, saved.subtitle.label)
              : null,
          )
          setPendingRestore(null)
          if (saved.subtitle && !subtitleMatchesFile) {
            setPlayerNotice('The movie changed since the subtitle was saved, so the old subtitle was not restored.')
          }
          if ((!saved.subtitle || !subtitleMatchesFile) && /\.mkv$/i.test(file.name)) {
            const requestId = subtitleExtractionId.current
            setPlayerNotice('Checking for supported embedded subtitles…')
            void extractMkvSubtitle(file, requestId)
          }
          return
        }

        setPlayerNotice(
          saved.handle
            ? 'A saved movie is ready to restore. Choose Restore saved movie to grant access.'
            : 'Choose the saved movie again to restore it. The video itself was not stored.',
        )
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setPlayerError(error instanceof Error ? error.message : `Could not restore saved media: ${String(error)}`)
        }
      })
      .finally(() => {
        if (!cancelled) setPersistenceReady(true)
      })

    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (!persistenceReady || !media) return

    const save = media.kind === 'link'
      ? saveMedia({
          kind: 'link',
          src: media.src,
          title: media.title,
          subtitle: subtitle ? { blob: subtitle.blob, label: subtitle.label } : null,
        })
      : saveMedia({
          kind: 'file',
          handle: media.handle ?? null,
          title: media.title,
          size: media.fileSize ?? 0,
          lastModified: media.fileLastModified ?? 0,
          subtitle: subtitle ? { blob: subtitle.blob, label: subtitle.label } : null,
        })
    void save.catch((error: unknown) => {
      setPlayerError(error instanceof Error ? error.message : `Could not save media details: ${String(error)}`)
    })
  }, [media, subtitle, persistenceReady])

  useEffect(() => {
    const hasMessage = Boolean(playerError || subtitleError || playerNotice || autoplayBlocked)
    if (!hasMessage) return

    const timer = window.setTimeout(() => {
      setPlayerError('')
      setSubtitleError('')
      setPlayerNotice('')
      setAutoplayBlocked(false)
    }, 10000)

    return () => window.clearTimeout(timer)
  }, [playerError, subtitleError, playerNotice, autoplayBlocked])

  function cancelSubtitleExtraction() {
    subtitleExtractionId.current += 1
    ffmpegRef.current?.terminate()
    ffmpegRef.current = null
  }

  function cancelRemoteSubtitleLookup() {
    remoteSubtitleRequest.current?.abort()
    remoteSubtitleRequest.current = null
  }

  async function findRemoteSubtitle(videoUrl: string) {
    cancelRemoteSubtitleLookup()
    const sidecarUrl = new URL(videoUrl)
    const extension = sidecarUrl.pathname.match(/\.[^./]+$/)?.[0]
    if (!extension) return

    const controller = new AbortController()
    remoteSubtitleRequest.current = controller
    const basePath = sidecarUrl.pathname.slice(0, -extension.length)
    const label = sidecarUrl.pathname.split('/').at(-1)?.replace(/\.[^.]+$/, '') || sidecarUrl.hostname

    try {
      for (const sidecarExtension of ['.srt', '.vtt']) {
        sidecarUrl.pathname = `${basePath}${sidecarExtension}`
        let response: Response
        try {
          response = await fetch(sidecarUrl, { signal: controller.signal })
        } catch {
          if (controller.signal.aborted) return
          continue
        }

        if (!response.ok) continue

        try {
          const downloadedText = await response.text()
          if (controller.signal.aborted) return

          const subtitleText = sidecarExtension === '.srt'
            ? convertSrtToVtt(downloadedText)
            : downloadedText
          if (
            sidecarExtension === '.vtt' &&
            !/^(?:\uFEFF)?WEBVTT(?:[ \t].*)?(?:\r?\n|$)/.test(subtitleText)
          ) {
            continue
          }

          setSubtitleSourceText(subtitleText)
          setSubtitleOffsetSeconds(0)
          setSubtitle(createSubtitleTrackFromVtt(subtitleText, label))
          setSubtitleError('')
          return
        } catch {
          if (controller.signal.aborted) return
        }
      }
    } finally {
      if (remoteSubtitleRequest.current === controller) {
        remoteSubtitleRequest.current = null
      }
    }
  }

  function loadFile(file: File, extractEmbeddedSubtitles = true, handle?: VideoFileHandle) {
    if (!file.type.startsWith('video/') && !videoFileExtension.test(file.name)) {
      setPlayerError('Choose a video file to start watching.')
      return
    }

    restoreCancelled.current = true
    cancelRemoteSubtitleLookup()
    const saved = pendingRestore?.kind === 'file' &&
      pendingRestore.title === file.name &&
      pendingRestore.size === file.size &&
      pendingRestore.lastModified === file.lastModified
      ? pendingRestore
      : null
    cancelSubtitleExtraction()
    setUrlError('')
    setPlayerError('')
    setSubtitleError('')
    setPlayerNotice(
      handle
        ? ''
        : 'This movie was opened without a persistent file handle. Choose it using Choose a file to restore it after reloading.',
    )
    setAutoplayBlocked(false)
    autoplayAttemptedFor.current = null
    setSubtitleOffsetSeconds(0)
    setSubtitleSourceText(null)
    setSubtitle(saved?.subtitle ? createSubtitleTrack(saved.subtitle.blob, saved.subtitle.label) : null)
    setMedia({
      src: URL.createObjectURL(file),
      title: file.name,
      kind: 'file',
      handle,
      fileSize: file.size,
      fileLastModified: file.lastModified,
    })

    if (extractEmbeddedSubtitles && !saved?.subtitle && /\.mkv$/i.test(file.name)) {
      const requestId = subtitleExtractionId.current
      setPlayerNotice('Checking for supported embedded subtitles…')
      void extractMkvSubtitle(file, requestId)
    }
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0]
    if (file) loadFile(file)
    event.currentTarget.value = ''
  }

  async function handleChooseFile() {
    if (!supportsVideoFilePicker()) {
      fileInputRef.current?.click()
      return
    }

    try {
      const chosen = await chooseVideoFile()
      if (chosen) {
        loadFile(chosen.file, true, chosen.handle)
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return
      setPlayerError(error instanceof Error ? error.message : `Could not open the video file: ${String(error)}`)
    }
  }

  function clearCurrentMedia() {
    restoreCancelled.current = true
    setPendingRestore(null)
    setUrl('')
    setUrlError('')
    setPlayerError('')
    setSubtitleError('')
    setPlayerNotice('Current media and subtitle removed.')
    setAutoplayBlocked(false)
    autoplayAttemptedFor.current = null
    setSubtitleOffsetSeconds(0)
    setSubtitleSourceText(null)
    cancelSubtitleExtraction()
    cancelRemoteSubtitleLookup()
    setSubtitle(null)
    setMedia(null)
    void deleteSavedMedia().catch((error: unknown) => {
      setPlayerError(error instanceof Error ? error.message : 'Could not clear saved media.')
    })
  }

  function loadRemoteUrl(trimmedUrl: string): boolean {
    setPersistenceReady(true)
    let parsedUrl: URL

    try {
      parsedUrl = new URL(trimmedUrl)
    } catch {
      setUrlError('Enter a valid link to a video file.')
      return false
    }

    if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
      setUrlError('Video links must start with http:// or https://.')
      return false
    }

    restoreCancelled.current = true
    setPendingRestore(null)
    setUrl(parsedUrl.href)
    setUrlError('')
    setPlayerError('')
    setSubtitleError('')
    setPlayerNotice('')
    setAutoplayBlocked(false)
    autoplayAttemptedFor.current = null
    setSubtitleOffsetSeconds(0)
    setSubtitleSourceText(null)
    cancelSubtitleExtraction()
    cancelRemoteSubtitleLookup()
    setSubtitle(null)
    setMedia({
      src: parsedUrl.href,
      title: parsedUrl.pathname.split('/').filter(Boolean).at(-1) || parsedUrl.hostname,
      kind: 'link',
    })
    void findRemoteSubtitle(parsedUrl.href)
    return true
  }

  function handleUrlSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    loadRemoteUrl(url.trim())
  }

  async function loadSubtitleFile(file: File) {
    if (!file) return

    cancelSubtitleExtraction()
    cancelRemoteSubtitleLookup()
    setPlayerNotice('')
    setSubtitleError('')
    if (!media) {
      setPlayerError('Load a video before choosing its subtitle file.')
      return
    }

    if (!isSubtitleFile(file)) {
      setPlayerError('Choose an SRT subtitle file.')
      return
    }

    try {
      const subtitleText = convertSrtToVtt(await file.text())
      setSubtitleSourceText(subtitleText)
      setSubtitleOffsetSeconds(0)
      setSubtitle(createSubtitleTrackFromVtt(subtitleText, file.name.replace(/\.srt$/i, '')))
      setPlayerError('')
      setPlayerNotice('Subtitles loaded. Use the video controls to turn captions on or off.')
    } catch (error) {
      setPlayerError(error instanceof Error ? error.message : 'Could not read this subtitle file.')
    }
  }

  async function createSubtitleFromSrt(file: File): Promise<SubtitleTrack> {
    const webVtt = convertSrtToVtt(await file.text())
    return createSubtitleTrackFromVtt(webVtt, file.name.replace(/\.srt$/i, ''))
  }

  function handleSubtitleChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0]
    event.currentTarget.value = ''
    if (file) void loadSubtitleFile(file)
  }

  async function extractMkvSubtitle(file: File, requestId: number) {
    const ffmpeg = new FFmpeg()
    ffmpegRef.current = ffmpeg
    const inputName = 'input.mkv'
    const inputPath = `/input/${inputName}`
    const outputName = 'subtitle.vtt'
    const logs: string[] = []
    const onLog = ({ message }: { message: string }) => {
      logs.push(message)
      if (logs.length > 100) logs.shift()
    }
    const currentRequest = () => subtitleExtractionId.current === requestId

    ffmpeg.on('log', onLog)
    try {
      await ffmpeg.load({ coreURL, wasmURL })
      if (!currentRequest()) return

      await ffmpeg.createDir('/input')
      const mounted = await ffmpeg.mount(
        FFFSType.WORKERFS,
        { blobs: [{ name: inputName, data: file }] },
        '/input',
      )
      if (!mounted) throw new Error('The MKV file could not be opened for subtitle extraction.')

      setPlayerNotice('Checking the first embedded subtitle track…')
      await ffmpeg.exec(['-hide_banner', '-i', inputPath])
      if (!currentRequest()) return

      const streamLines = logs.flatMap((message) => message.split(/\r?\n/))

      const subtitleStreams = streamLines
        .map((line) => line.match(/Stream #0:(\d+)(?:\[[^\]]+\])?(?:\([^)]*\))?:\s*Subtitle:\s*([^,\s]+)/i))
        .filter((match): match is RegExpMatchArray => match !== null)
      const firstSubtitle = subtitleStreams[0]

      if (!firstSubtitle) {
        setPlayerNotice('No embedded subtitle track was found.')
        return
      }

      const [, streamIndex, codec] = firstSubtitle
      const normalizedCodec = codec.toLowerCase()
      if (normalizedCodec !== 'subrip' && normalizedCodec !== 'ass' && normalizedCodec !== 'webvtt') {
        setPlayerNotice('The first embedded subtitle track is not S_TEXT/UTF8, S_TEXT/ASS, or WebVTT, so it was not extracted.')
        return
      }

      setPlayerNotice('Extracting the embedded subtitle…')
      const result = await ffmpeg.exec([
        '-i', inputPath,
        '-map', `0:${streamIndex}`,
        '-c:s', 'webvtt',
        outputName,
      ])
      if (!currentRequest()) return

      const files = await ffmpeg.listDir('/')
      if (result !== 0 || !files.some((entry) => entry.name === outputName && !entry.isDir)) {
        const details = logs
          .filter((message) => /error|failed|unsupported|invalid/i.test(message))
          .slice(-3)
        throw new Error(
          `FFmpeg could not convert the embedded ${normalizedCodec === 'ass' ? 'S_TEXT/ASS' : 'S_TEXT/UTF8'} track to WebVTT.${details.length ? ` ${details.join(' | ')}` : ''}`,
        )
      }

      const subtitleData = await ffmpeg.readFile(outputName)
      if (typeof subtitleData === 'string') throw new Error('The extracted subtitle file could not be read.')
      if (!currentRequest()) return

      const subtitleText = new TextDecoder().decode(subtitleData)
      setSubtitleSourceText(subtitleText)
      setSubtitleOffsetSeconds(0)
      setSubtitle(createSubtitleTrackFromVtt(
        subtitleText,
        normalizedCodec === 'ass' ? 'Embedded ASS subtitles' : 'Embedded SRT subtitles',
      ))
      setSubtitleError('')
      setPlayerNotice('Embedded subtitles loaded. Use the video controls to turn captions on or off.')
    } catch (error) {
      if (currentRequest()) {
        setSubtitleError(
          error instanceof Error
            ? `Could not extract embedded subtitles: ${error.message}`
            : `Could not extract embedded subtitles: ${String(error)}`,
        )
        setPlayerNotice('')
      }
    } finally {
      ffmpeg.off('log', onLog)
      ffmpeg.terminate()
      if (ffmpegRef.current === ffmpeg) ffmpegRef.current = null
    }
  }

  function handleSubtitleOffset(deltaSeconds: number) {
    if (!subtitleSourceText || !subtitle) return

    const nextOffset = Number((subtitleOffsetSeconds + deltaSeconds).toFixed(1))
    setSubtitleOffsetSeconds(nextOffset)
    setSubtitle(createSubtitleTrackFromVtt(subtitleSourceText, subtitle.label, nextOffset))
  }

  function handleVideoCanPlay(event: SyntheticEvent<HTMLVideoElement> | HTMLVideoElement) {
    const video = 'currentTarget' in event ? event.currentTarget : event
    const savedVolume = getStoredVideoVolume()
    const savedMuted = getStoredVideoMuted()

    if (savedVolume !== null) video.volume = savedVolume
    if (savedMuted !== null) video.muted = savedMuted

    if (autoplayAttemptedFor.current === media?.src) return

    autoplayAttemptedFor.current = media?.src ?? null
    void video.play().then(
      () => setAutoplayBlocked(false),
      () => setAutoplayBlocked(true),
    )
  }

  async function handleDrop(event: DragEvent<HTMLElement>) {
    event.preventDefault()
    setIsDragging(false)
    const files = Array.from(event.dataTransfer.files)
    if (files.length === 0) return

    setPlayerError('')
    setPlayerNotice('')

    if (files.length === 1) {
      const [file] = files
      if (isSubtitleFile(file)) {
        void loadSubtitleFile(file)
      } else {
        const item = Array.from(event.dataTransfer.items).find(
          (candidate) => candidate.kind === 'file' && candidate.getAsFile()?.name === file.name,
        )
        let handle: VideoFileHandle | null = null
        try {
          handle = await getDroppedVideoHandle(item)
        } catch (error) {
          setPlayerNotice(error instanceof Error ? error.message : `Could not retain movie access: ${String(error)}`)
        }
        loadFile(file, true, handle ?? undefined)
      }
      return
    }

    const videos = files.filter(isVideoFile)
    const subtitles = files.filter(isSubtitleFile)
    if (files.length !== 2 || videos.length !== 1 || subtitles.length !== 1) {
      setPlayerError('Drop one video and one SRT subtitle file together.')
      return
    }

    const [video] = videos
    const [subtitleFile] = subtitles
    const videoItem = Array.from(event.dataTransfer.items).find(
      (candidate) => candidate.kind === 'file' && candidate.getAsFile()?.name === video.name,
    )
    const handlePromise = getDroppedVideoHandle(videoItem).catch((error: unknown) => {
      setPlayerNotice(error instanceof Error ? error.message : `Could not retain movie access: ${String(error)}`)
      return null
    })
    cancelSubtitleExtraction()
    cancelRemoteSubtitleLookup()
    void (async () => {
      try {
        const [track, handle] = await Promise.all([
          createSubtitleFromSrt(subtitleFile),
          handlePromise,
        ])
        const subtitleText = convertSrtToVtt(await subtitleFile.text())
        loadFile(video, false, handle ?? undefined)
        setSubtitleSourceText(subtitleText)
        setSubtitleOffsetSeconds(0)
        setSubtitle(track)
        setPlayerError('')
        setSubtitleError('')
        setPlayerNotice('Subtitles loaded. Use the video controls to turn captions on or off.')
      } catch (error) {
        setPlayerError(error instanceof Error ? error.message : 'Could not read this subtitle file.')
      }
    })()
  }

  async function handleRestoreSavedMovie() {
    if (!pendingRestore || pendingRestore.kind !== 'file') return

    if (!pendingRestore.handle) {
      fileInputRef.current?.click()
      return
    }

    try {
      const permission = await pendingRestore.handle.requestPermission?.({ mode: 'read' })
      if (permission && permission !== 'granted') {
        setPlayerNotice('Access was not granted. Choose the saved movie again to restore it.')
        return
      }
      const file = await pendingRestore.handle.getFile()
      loadFile(file, !pendingRestore.subtitle, pendingRestore.handle)
    } catch (error) {
      setPlayerError(error instanceof Error ? error.message : `Could not restore the movie: ${String(error)}`)
    }
  }

  const mediaSourceBadge = media ? (media.kind === 'file' ? 'LOCAL' : 'REMOTE') : null

  return (
    <main className="app-shell">
      <header className={`topbar${isNavOpen ? ' is-nav-open' : ''}`}>
        <div className="brand-group">
          <a className="brand" href="/" aria-label="Couch home">
            <img src={couchLogo} alt="" />
            <span>Couch</span>
          </a>
          {mediaSourceBadge && (
            <span className={`local-badge${media?.kind === 'link' ? ' remote-badge' : ''}`}>
              <span /> {mediaSourceBadge}
            </span>
          )}
        </div>

        <button
          type="button"
          className="nav-collapse-toggle"
          aria-label={isNavOpen ? 'Collapse toolbar' : 'Expand toolbar'}
          aria-expanded={isNavOpen}
          onClick={() => setIsNavOpen((open) => !open)}
        >
          <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
            <path d="M5 7.5 10 12.5 15 7.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>

        <div className="topbar-actions">
          <div className="toolbar-inline">
            <input
              ref={fileInputRef}
              className="visually-hidden"
              type="file"
              accept="video/*,.mkv,.avi"
              onChange={handleFileChange}
              aria-label="Choose a video file"
            />
            {!media && (
              <button className="secondary-button nav-button" onClick={() => void handleChooseFile()}>
                <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
                  <path d="M10 13V3m0 0L6.5 6.5M10 3l3.5 3.5M4 12.5v3A1.5 1.5 0 0 0 5.5 17h9a1.5 1.5 0 0 0 1.5-1.5v-3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                Load Media
              </button>
            )}
            {media && (
              <button className="secondary-button danger-button nav-button" onClick={clearCurrentMedia}>
                Remove Media
              </button>
            )}
            <input
              ref={subtitleInputRef}
              className="visually-hidden"
              type="file"
              accept=".srt,application/x-subrip"
              onChange={handleSubtitleChange}
              aria-label="Choose an SRT subtitle file"
              disabled={!media}
            />
            {!subtitle && (
              <button
                className="secondary-button nav-button"
                onClick={() => subtitleInputRef.current?.click()}
                disabled={!media}
              >
                <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
                  <path d="M10 13V3m0 0L6.5 6.5M10 3l3.5 3.5M4 12.5v3A1.5 1.5 0 0 0 5.5 17h9a1.5 1.5 0 0 0 1.5-1.5v-3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                Load Subtitle
              </button>
            )}
            {subtitle && (
              <div className="subtitle-offset-controls">
                <button
                  type="button"
                  className="secondary-button nav-button subtitle-offset-button danger-button"
                  onClick={() => setSubtitle(null)}
                  aria-label="Remove the current subtitle track"
                >
                  Remove Subtitle
                </button>
                <button
                  type="button"
                  className="secondary-button nav-button subtitle-offset-button"
                  onClick={() => handleSubtitleOffset(-0.5)}
                  aria-label="Delay subtitles by half a second"
                  title='Fixes delayed subtitle'
                >
                  -0.5s
                </button>
                <button
                  type="button"
                  className="secondary-button nav-button subtitle-offset-button"
                  onClick={() => handleSubtitleOffset(0.5)}
                  aria-label="Advance subtitles by half a second"
                  title='Fixes advanced subtitle'
                >
                  +0.5s
                </button>
                <span className="subtitle-offset-label">{subtitleOffsetSeconds === 0 ? 'sync' : `${subtitleOffsetSeconds > 0 ? '+' : ''}${subtitleOffsetSeconds.toFixed(1)}s`}</span>
              </div>
            )}
            {(media || subtitle) && (
              <button className="secondary-button danger-button nav-button" onClick={clearCurrentMedia}>
                Reset
              </button>
            )}
          </div>

          <form className="nav-url-form" onSubmit={handleUrlSubmit} noValidate>
            <label className="visually-hidden" htmlFor="video-url">Video URL</label>
            <div className={`nav-url-input${urlError ? ' has-error' : ''}`}>
              <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
                <path d="M8.1 11.9a3 3 0 0 0 4.24 0l2.12-2.12a3 3 0 0 0-4.24-4.24L9 6.76m2.9 1.34a3 3 0 0 0-4.24 0l-2.12 2.12a3 3 0 0 0 4.24 4.24L11 13.24" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <input
                id="video-url"
                type="url"
                value={url}
                onChange={(event) => {
                  setUrl(event.target.value)
                  setUrlError('')
                }}
                placeholder="https://example.com/video.mp4"
                aria-describedby={urlError ? 'url-error' : undefined}
              />
              <button type="submit" className="load-button">Load</button>
            </div>
            {urlError && <p className="url-error" id="url-error" role="alert">{urlError}</p>}
          </form>
        </div>
      </header>

      <section className="workspace">
        <section
          className={`player-frame${isDragging ? ' is-dragging' : ''}${media ? ' has-media' : ''}`}
          aria-label="Video player"
          onDragOver={(event) => {
            event.preventDefault()
            setIsDragging(true)
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
        >
          {media ? (
            <VideoPlayer title={media.title}>
              <VideoSkin>
                <Video
                  key={media.src}
                  ref={videoRef}
                  className="video"
                  src={media.src}
                  playsInline
                  preload="metadata"
                  onError={() => setPlayerError(
                    media.kind === 'file' && /\.mkv$/i.test(media.title)
                      ? 'This MKV could not be played by your browser. Support depends on the browser and the video/audio codecs in the file.'
                      : 'This video could not be played. Check the link or try another video file.',
                  )}
                  onCanPlay={(event) => {
                    setPlayerError('')
                    handleVideoCanPlay(event)
                  }}
                  onVolumeChange={(event) => {
                    const video = event.currentTarget
                    setStoredVideoVolume(video.volume)
                    setStoredVideoMuted(video.muted)
                  }}
                  onPlay={() => setAutoplayBlocked(false)}
                >
                  {subtitle && (
                    <track
                      key={subtitle.src}
                      kind="subtitles"
                      src={subtitle.src}
                      srcLang="en"
                      label={subtitle.label}
                      default
                      onError={() => setPlayerError('The subtitle file could not be loaded by the browser.')}
                    />
                  )}
                  Your browser does not support video playback.
                </Video>
              </VideoSkin>
            </VideoPlayer>
          ) : (
            <div className="player-empty">
              <div className="play-mark" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none">
                  <path d="m9 6 10 6-10 6V6Z" fill="currentColor" />
                </svg>
              </div>
              <p className="empty-title">Ready when you are</p>
              <p className="empty-copy">Choose a video or drop one right here</p>
              <button className="browse-button" onClick={() => void handleChooseFile()}>
                <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
                  <path d="M10 13V3m0 0L6.5 6.5M10 3l3.5 3.5M4 12.5v3A1.5 1.5 0 0 0 5.5 17h9a1.5 1.5 0 0 0 1.5-1.5v-3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                Open a video
              </button>
              {pendingRestore?.kind === 'file' && (
                <button className="secondary-button" onClick={() => void handleRestoreSavedMovie()}>
                  Restore saved movie
                </button>
              )}
              <span className="drop-hint">or drop one video and one subtitle together</span>
            </div>
          )}
          {isDragging && <div className="drop-overlay">Drop a video or SRT/VTT subtitle file</div>}
        </section>

        {playerError && <p className="error-message" role="alert">{playerError}</p>}
        {subtitleError && <p className="error-message" role="alert">{subtitleError}</p>}
        {playerNotice && <p className="player-notice" role="status">{playerNotice}</p>}
        {autoplayBlocked && <p className="player-notice" role="status">Autoplay was blocked by your browser. Press Play to start the video.</p>}
      </section>
      <footer className="footer">
        <p className="privacy-note">
          <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <path d="M8 2.25 3.5 4v3.5c0 2.8 1.9 5.25 4.5 6.25 2.6-1 4.5-3.45 4.5-6.25V4L8 2.25Z" stroke="currentColor" strokeWidth="1.25" strokeLinejoin="round" />
            <path d="m6.25 7.75 1.2 1.2 2.5-2.5" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          Video bytes stay on your device; Couch saves only file access, links, and subtitle data locally.
        </p>
        <div>© {new Date().getFullYear()} Couch. All rights reserved.</div>
      </footer>
    </main>
  )
}

export default App
