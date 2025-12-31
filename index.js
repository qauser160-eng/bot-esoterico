const express = require('express');
const bodyParser = require('body-parser');
const axios = require('axios');
const app = express();

app.use(bodyParser.json());

const PORT = process.env.PORT || 3000;

const VERIFY_TOKEN = process.env.VERIFY_TOKEN || 'mi_token_secreto';
const PAGE_ACCESS_TOKEN = process.env.PAGE_ACCESS_TOKEN || 'tu_page_access_token';

let userStates = {};

app.get('/webhook', (req, res) => {
    const mode = req.query['hub.mode'];
    const token = req.query['hub.verify_token'];
    const challenge = req.query['hub.challenge'];

    if (mode && token) {
        if (mode === 'subscribe' && token === VERIFY_TOKEN) {
            console.log('WEBHOOK_VERIFICADO');
            res.status(200).send(challenge);
        } else {
            res.sendStatus(403);
        }
    }
});

app.post('/webhook', async (req, res) => {
    const body = req.body;
    if (body.object === 'page') {
        body.entry.forEach(async (entry) => {
            const webhookEvent = entry.messaging[0];
            const senderPsid = webhookEvent.sender.id;

            if (!userStates[senderPsid]) {
                await sendWelcome(senderPsid);
                userStates[senderPsid] = { step: 'awaiting_category' };
            } else if (webhookEvent.message && webhookEvent.message.text) {
                await handleMessage(senderPsid, webhookEvent.message.text);
            } else if (webhookEvent.postback && webhookEvent.postback.payload) {
                await handlePostback(senderPsid, webhookEvent.postback.payload);
            }
        });
        res.status(200).send('EVENT_RECEIVED');
    } else {
        res.sendStatus(404);
    }
});

async function sendWelcome(senderPsid) {
    const response = {
        attachment: {
            type: "template",
            payload: {
                template_type: "button",
                text: `✨ Bienvenido(a) ✨\n\nGracias por escribirnos.\nEste es un espacio de orientación espiritual, totalmente confidencial.\n\nLa consulta inicial es gratuita y nos permite conocer tu situación para guiarte de la mejor manera.\n\nPara ayudarte mejor, cuéntanos en qué área espiritual deseas recibir orientación en este momento.`,
                buttons: [
                    { type: "postback", title: "En el amor", payload: "LOVE" },
                    { type: "postback", title: "Limpieza espiritual", payload: "CLEANING" },
                    { type: "postback", title: "Consulta general", payload: "GENERAL" }
                ]
            }
        }
    };
    await callSendAPI(senderPsid, response);
}

async function handlePostback(senderPsid, payload) {
    if (!userStates[senderPsid]) userStates[senderPsid] = {};
    if (payload === 'LOVE') {
        userStates[senderPsid].step = 'awaiting_problem';
        userStates[senderPsid].category = 'amor';
        await callSendAPI(senderPsid, { text: "💖 Has seleccionado *Amor y pareja*. Por favor, cuéntanos tu situación." });
    } else if (payload === 'CLEANING') {
        userStates[senderPsid].step = 'awaiting_problem';
        userStates[senderPsid].category = 'limpieza espiritual';
        await callSendAPI(senderPsid, { text: "🔮 Has seleccionado *Limpieza espiritual*. Cuéntanos qué deseas mejorar." });
    } else if (payload === 'GENERAL') {
        userStates[senderPsid].step = 'awaiting_problem';
        userStates[senderPsid].category = 'consulta general';
        await callSendAPI(senderPsid, { text: "🌿 Has seleccionado *Consulta general*. Por favor, descríbenos tu situación." });
    } else if (payload.startsWith('BUDGET_')) {
        userStates[senderPsid].budget = payload.replace('BUDGET_', '');
        userStates[senderPsid].step = 'awaiting_phone';
        await callSendAPI(senderPsid, { text: "✅ Ahora necesitamos tu número de teléfono con indicativo de país para que nuestro maestro pueda contactarte. Recuerda que la consulta es gratuita." });
    }
}

async function handleMessage(senderPsid, text) {
    const state = userStates[senderPsid];

    if (!state) {
        await sendWelcome(senderPsid);
        userStates[senderPsid] = { step: 'awaiting_category' };
        return;
    }

    if (state.step === 'awaiting_problem') {
        state.problem = text;
        state.step = 'awaiting_budget';
        const response = {
            attachment: {
                type: "template",
                payload: {
                    template_type: "button",
                    text: "Para continuar, selecciona en qué rango de presupuesto te encuentras:",
                    buttons: [
                        { type: "postback", title: "$10 - $50", payload: "BUDGET_10-50" },
                        { type: "postback", title: "$50 - $100", payload: "BUDGET_50-100" },
                        { type: "postback", title: "$100+", payload: "BUDGET_100+" }
                    ]
                }
            }
        };
        await callSendAPI(senderPsid, response);
    } else if (state.step === 'awaiting_phone') {
        state.phone = text;
        state.step = 'done';
        await callSendAPI(senderPsid, { text: `✨ Gracias. Nuestro maestro se pondrá en contacto contigo lo antes posible. Recuerda que la consulta inicial es gratuita.` });
    } else {
        await callSendAPI(senderPsid, { text: "Por favor, selecciona una opción para continuar." });
    }
}

async function callSendAPI(senderPsid, response) {
    const requestBody = {
        recipient: { id: senderPsid },
        message: response
    };
    try {
        await axios.post(
            `https://graph.facebook.com/v16.0/me/messages?access_token=${process.env.PAGE_ACCESS_TOKEN}`,
            requestBody
        );
    } catch (error) {
        console.error('Error enviando mensaje:', error.response?.data || error.message);
    }
}

app.listen(PORT, () => console.log(`Servidor corriendo en puerto ${PORT}`));
