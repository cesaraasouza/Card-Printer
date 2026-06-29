# Card Prototype Print

Aplicação web estática para importar CSV, validar layout, revisar registros e imprimir protótipos de cartão.

## Layout esperado do CSV

O cabeçalho deve conter exatamente estas colunas, nesta ordem:

```csv
LINHA_01,LINHA_02,LINHA_03,LINHA_04,PROJETO,CVV,TRILHA01,TRILHA02,TRILHA03
```

- `LINHA_01` a `LINHA_04`: linhas impressas no cartão.
- `PROJETO`: campo impresso no canto superior direito.
- `CVV`: campo impresso na parte inferior do cartão.
- `TRILHA01`, `TRILHA02`, `TRILHA03`: campos de codificação magnética, não impressos no layout do cartão.

## Como publicar no GitHub Pages

1. Crie um novo repositório no GitHub.
2. Faça upload dos arquivos `index.html`, `styles.css`, `app.js` e `sample.csv` na raiz do repositório.
3. Acesse **Settings > Pages**.
4. Em **Build and deployment**, selecione **Deploy from a branch**.
5. Selecione a branch `main` e a pasta `/root`.
6. Aguarde a publicação e abra a URL gerada pelo GitHub Pages.

A aplicação não depende de backend e roda 100% no navegador.
