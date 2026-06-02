# Sakura Fit Web

Web app simples para registro de:

- dieta por dia e horario
- medidas corporais (peso, abdominal e cintura)
- metas de pedalada (diaria, semanal e mensal)

## Rodar localmente

Como e um site estatico, basta abrir o `index.html` no navegador.

Se quiser subir um servidor local com Node:

```bash
npx serve .
```

## Publicar no GitHub Pages

1. Crie um repositorio no GitHub e envie os arquivos.
2. No repositorio, abra **Settings > Pages**.
3. Em **Build and deployment**, selecione:
   - **Source**: Deploy from a branch
   - **Branch**: `main` e pasta `/ (root)`
4. Salve.
5. Aguarde 1-3 minutos e abra a URL gerada do Pages.

## Persistencia de dados

Os dados ficam salvos no navegador via `localStorage`.
Se limpar os dados do navegador, os registros serao apagados.
