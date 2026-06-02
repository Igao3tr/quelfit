# Quel Fit Web

App web para registro de dieta semanal, medidas corporais e pedaladas, com login e dados no **Supabase**.

## Rodar localmente

1. Copie `config.example.js` para `config.js`.
2. Em **Supabase > Project Settings > API**, use a chave **`anon` `public`** (não use a secret no navegador).
3. Suba um servidor local:

```bash
npx serve .
```

4. Abra `http://localhost:3000/auth.html`, cadastre-se e use o app.

## Publicar no GitHub Pages

1. Envie os arquivos para o GitHub (não commite `config.js` com chave real).
2. **Settings > Pages** → branch `main`, pasta `/ (root)`.
3. A entrada do app é `auth.html`.

## Onde os dados são salvos

| Recurso | Tabela(s) Supabase |
|--------|---------------------|
| Login/cadastro | `users` |
| Tabela da dieta | `dietas`, `refeicoes_dieta` |
| “Dia seguido?” | `dieta_dia_seguido` (`user_id`, `data`, `seguiu`) — rode `supabase/dieta-dia-seguido.sql` |
| Pedaladas (km por dia) | `bicicleta` (`user_id`, `percorrido`, `data`) — rode `supabase/bicicleta-add-date.sql` |
| Medidas | `medidas` (`abddomem` = abdominal) |
| Metas diária/semanal/mensal | `bicicleta_medida` (uma linha por usuário, `id` = `users.id`) |

Na primeira entrada após login, dados antigos do `localStorage` são enviados ao Supabase automaticamente (se o banco estiver vazio).
