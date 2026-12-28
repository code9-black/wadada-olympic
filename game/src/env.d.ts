/* 시험할 때만 다른 데이터베이스를 쓴다: PUBLIC_DB=... npm run build */
interface ImportMeta { readonly env: { readonly PUBLIC_DB?: string; readonly PUBLIC_PROBE?: string } }
