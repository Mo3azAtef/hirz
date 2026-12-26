export interface SniffedType {
  key: string
  label: string
  mime: string
  extensions: string[]
  risky: boolean
}

function startsWith(bytes: Uint8Array, signature: number[]) {
  if (bytes.length < signature.length) return false
  return signature.every((value, index) => bytes[index] === value)
}

function containsAscii(bytes: Uint8Array, needle: string) {
  const pattern = new TextEncoder().encode(needle)
  outer: for (let i = 0; i <= bytes.length - pattern.length; i++) {
    for (let j = 0; j < pattern.length; j++) {
      if (bytes[i + j] !== pattern[j]) continue outer
    }
    return true
  }
  return false
}

function looksLikeText(bytes: Uint8Array) {
  const sample = bytes.subarray(0, Math.min(bytes.length, 2048))
  if (sample.length === 0) return false
  let printable = 0
  for (const byte of sample) {
    if (byte === 9 || byte === 10 || byte === 13 || (byte >= 32 && byte !== 127)) printable++
  }
  return printable / sample.length > 0.9
}

/**
 * Identifies a file from its leading bytes instead of trusting its extension.
 * Only the first 64KB are inspected here; callers may upload the full file to Kaspersky for scanning and never persist it.
 */
export function sniffFileType(bytes: Uint8Array): SniffedType {
  if (startsWith(bytes, [0x25, 0x50, 0x44, 0x46])) {
    return { key: 'pdf', label: 'مستند PDF', mime: 'application/pdf', extensions: ['pdf'], risky: false }
  }
  if (startsWith(bytes, [0x50, 0x4b, 0x03, 0x04]) || startsWith(bytes, [0x50, 0x4b, 0x05, 0x06])) {
    if (containsAscii(bytes, 'AndroidManifest.xml')) {
      return { key: 'apk', label: 'تطبيق أندرويد (APK)', mime: 'application/vnd.android.package-archive', extensions: ['apk', 'xapk'], risky: true }
    }
    if (containsAscii(bytes, 'word/')) {
      return { key: 'docx', label: 'مستند Word (DOCX)', mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', extensions: ['docx', 'docm', 'dotx'], risky: false }
    }
    if (containsAscii(bytes, 'xl/')) {
      return { key: 'xlsx', label: 'جدول Excel (XLSX)', mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', extensions: ['xlsx', 'xlsm', 'xltx'], risky: false }
    }
    if (containsAscii(bytes, 'ppt/')) {
      return { key: 'pptx', label: 'عرض PowerPoint (PPTX)', mime: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', extensions: ['pptx', 'pptm'], risky: false }
    }
    if (containsAscii(bytes, 'META-INF/')) {
      return { key: 'jar', label: 'أرشيف Java (JAR)', mime: 'application/java-archive', extensions: ['jar'], risky: true }
    }
    return { key: 'zip', label: 'أرشيف ZIP', mime: 'application/zip', extensions: ['zip'], risky: false }
  }
  if (startsWith(bytes, [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1])) {
    return { key: 'ole', label: 'مستند Office قديم (DOC/XLS/MSI)', mime: 'application/x-ole-storage', extensions: ['doc', 'xls', 'ppt', 'msi'], risky: true }
  }
  if (startsWith(bytes, [0x7f, 0x45, 0x4c, 0x46])) {
    return { key: 'elf', label: 'برنامج تنفيذي Linux (ELF)', mime: 'application/x-executable', extensions: ['elf', 'bin', 'so', 'run'], risky: true }
  }
  if (startsWith(bytes, [0x4d, 0x5a])) {
    return { key: 'pe', label: 'برنامج تنفيذي Windows (PE/EXE)', mime: 'application/vnd.microsoft.portable-executable', extensions: ['exe', 'dll', 'scr', 'com', 'cpl', 'sys'], risky: true }
  }
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47])) {
    return { key: 'png', label: 'صورة PNG', mime: 'image/png', extensions: ['png'], risky: false }
  }
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) {
    return { key: 'jpg', label: 'صورة JPEG', mime: 'image/jpeg', extensions: ['jpg', 'jpeg', 'jpe'], risky: false }
  }
  if (startsWith(bytes, [0x47, 0x49, 0x46, 0x38])) {
    return { key: 'gif', label: 'صورة GIF', mime: 'image/gif', extensions: ['gif'], risky: false }
  }
  if (startsWith(bytes, [0x52, 0x49, 0x46, 0x46]) && containsAscii(bytes.subarray(0, 16), 'WEBP')) {
    return { key: 'webp', label: 'صورة WebP', mime: 'image/webp', extensions: ['webp'], risky: false }
  }
  if (startsWith(bytes, [0x52, 0x61, 0x72, 0x21, 0x1a, 0x07])) {
    return { key: 'rar', label: 'أرشيف RAR', mime: 'application/vnd.rar', extensions: ['rar'], risky: false }
  }
  if (startsWith(bytes, [0x37, 0x7a, 0xbc, 0xaf, 0x27, 0x1c])) {
    return { key: '7z', label: 'أرشيف 7-Zip', mime: 'application/x-7z-compressed', extensions: ['7z'], risky: false }
  }
  if (startsWith(bytes, [0x1f, 0x8b])) {
    return { key: 'gzip', label: 'أرشيف GZIP', mime: 'application/gzip', extensions: ['gz', 'tgz'], risky: false }
  }
  if (startsWith(bytes, [0x23, 0x21])) {
    return { key: 'script', label: 'ملف نصي تنفيذي (Script)', mime: 'text/x-shellscript', extensions: ['sh', 'bash', 'py', 'pl'], risky: true }
  }
  if (containsAscii(bytes.subarray(0, 1024), '<?php')) {
    return { key: 'php', label: 'ملف PHP', mime: 'application/x-httpd-php', extensions: ['php', 'phtml'], risky: true }
  }
  if (looksLikeText(bytes)) {
    return { key: 'text', label: 'ملف نصي', mime: 'text/plain', extensions: ['txt', 'csv', 'md', 'json', 'xml', 'html', 'htm', 'js', 'css'], risky: false }
  }
  return { key: 'binary', label: 'ملف ثنائي غير معروف', mime: 'application/octet-stream', extensions: [], risky: false }
}

export function extensionOf(name: string) {
  const idx = name.lastIndexOf('.')
  return idx > 0 ? name.slice(idx + 1).toLowerCase() : ''
}
