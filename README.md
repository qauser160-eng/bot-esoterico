# Bot Esotérico

Chatbot para Messenger basado en Node.js con Express.

## Instalación

```bash
npm install
```

## Configuración

Define las variables de entorno en un archivo `.env`:

```
VERIFY_TOKEN=tu_token_secreto
PAGE_ACCESS_TOKEN=tu_page_access_token
PORT=3000
```

## Ejecución

```bash
npm start
```

## Webhook

- **Verificación**: GET `/webhook`
- **Mensajes**: POST `/webhook`
