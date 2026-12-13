# vendor/

`anthropic-sdk.js` es el SDK oficial de Anthropic para JavaScript
(`@anthropic-ai/sdk` 1.20.0) empaquetado para el navegador, sin compilador en el
proyecto. Para regenerarlo:

```bash
npm install @anthropic-ai/sdk@1.20.0 esbuild
echo 'import Anthropic from "@anthropic-ai/sdk"; window.AnthropicSDK = Anthropic;' > global.mjs
npx esbuild global.mjs --bundle --format=iife --minify --platform=browser \
  --target=es2020 --outfile=anthropic-sdk.js --legal-comments=none
```

y anteponer la línea de licencia. Licencia: Apache-2.0, en `LICENSE-anthropic-sdk.txt`.
