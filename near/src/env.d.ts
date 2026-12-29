declare module '*.woff2' { const url: string; export default url; }
declare module '*.mp3?url' { const url: string; export default url; }
declare module '*.mp3' { const url: string; export default url; }
interface ImportMeta { readonly env: { readonly PUBLIC_DB?: string; readonly PUBLIC_PROBE?: string; readonly PUBLIC_MEET?: string } }
