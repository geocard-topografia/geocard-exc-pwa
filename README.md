# GeoCard – Excentricidades (PWA)

Aplicativo PWA para cálculo e visualização de excentricidades EST × EXC.

## Como rodar localmente

```bash
npm install
npm run dev
```

Abra o endereço exibido (ex.: http://localhost:5173).

## Build e deploy

```bash
npm run build
npm run preview
```

### Publicar no Vercel
1. Suba este projeto para um repositório (GitHub).
2. No Vercel, importe o repositório e finalize o deploy.
3. No celular, abra a URL → **Adicionar à tela inicial** (ou use o botão "Instalar app").

### Observações
- Ícones em `public/icons/` (192/512). Substitua pelo logo oficial se quiser.
- `public/manifest.webmanifest` e `public/service-worker.js` já inclusos.
- O app funciona offline (cache básico do SW).
