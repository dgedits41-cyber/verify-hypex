require('dotenv').config();
console.log("Iniciando bot...");

const {
    Client,
    GatewayIntentBits,
    EmbedBuilder,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle
} = require('discord.js');

const express = require('express');
const axios = require('axios');
const fs = require('fs');

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMembers,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent
    ]
});

const app = express();
const verifiedFile = 'verificados.json';

function salvarUsuario(userID) {
    let data = [];

    if (fs.existsSync(verifiedFile)) {
        data = JSON.parse(fs.readFileSync(verifiedFile));
    }

    if (!data.includes(userID)) {
        data.push(userID);
        fs.writeFileSync(verifiedFile, JSON.stringify(data, null, 2));
    }
}

async function reaplicarCargos() {
    if (!fs.existsSync(verifiedFile)) return;

    const data = JSON.parse(fs.readFileSync(verifiedFile));
    const guild = await client.guilds.fetch(process.env.GUILD_ID);
    await guild.members.fetch();

    for (const userID of data) {
        try {
            const member = await guild.members.fetch(userID);
            if (!member.roles.cache.has(process.env.VERIFIED_ROLE_ID)) {
                await member.roles.add(process.env.VERIFIED_ROLE_ID);
            }
        } catch {}
    }
}

client.once('ready', async () => {
    console.log(`Bot online como ${client.user.tag}`);
    await reaplicarCargos();
});

client.on('messageCreate', async (message) => {

     if (message.content === "!painel") {

        // Busca até 100 mensagens recentes
        const messages = await message.channel.messages.fetch({ limit: 100 });

        // Filtra apenas mensagens do bot
        const botMessages = messages.filter(m => m.author.id === message.client.user.id);

        // Apaga todas mensagens do bot (embeds antigas inclusive)
        for (const msg of botMessages.values()) {
            await msg.delete().catch(() => {});
        }

        // Apaga o comando
        await message.delete().catch(() => {});

        if (message.channel.id !== process.env.VERIFY_CHANNEL_ID) return;

        const embed = new EmbedBuilder()
            .setTitle("🔐 Verificação Oficial")
            .setDescription(
                "Para acessar todos os canais do servidor e participar da comunidade, você precisa se verificar primeiro.\n\n" +
                "**Como funciona:**\n" +
                "• Clique no botão abaixo\n" +
                "• Complete a verificação\n" +
                "• Aguarde a confirmação\n\n" +
                "Após a verificação, você terá acesso completo ao servidor!"
            )
            .setColor(0x000cff)
            .setThumbnail("https://cdn.discordapp.com/attachments/1472980823107047544/1472980944528085103/Hypec.png")
            .setImage("https://cdn.discordapp.com/attachments/1472980823107047544/1472980943663796244/42c2c58cde0a82497ccb50522349782d.png")
            .setFooter({ text: "Hypex Community • Sistema Automático" });

        const button = new ButtonBuilder()
            .setLabel("Verificar-se")
            .setStyle(ButtonStyle.Link)
            .setEmoji("✅")
            .setURL(
                `https://discord.com/oauth2/authorize?client_id=${process.env.CLIENT_ID}` +
                `&response_type=code` +
                `&redirect_uri=${encodeURIComponent(process.env.CALLBACK_URL)}` +
                `&scope=identify%20guilds.join`
            );

        const row = new ActionRowBuilder().addComponents(button);

        await message.channel.send({
            embeds: [embed],
            components: [row]
        });
    }
});

app.get('/callback', async (req, res) => {

    const code = req.query.code;

    try {

        const tokenResponse = await axios.post(
            'https://discord.com/api/oauth2/token',
            new URLSearchParams({
                client_id: process.env.CLIENT_ID,
                client_secret: process.env.CLIENT_SECRET,
                grant_type: 'authorization_code',
                code: code,
                redirect_uri: process.env.CALLBACK_URL
            }),
            { headers: { 'Content-Type': 'application/x-www-form-urlencoded' } }
        );

        const { access_token } = tokenResponse.data;

        const userResponse = await axios.get(
            'https://discord.com/api/users/@me',
            { headers: { Authorization: `Bearer ${access_token}` } }
        );

        const user = userResponse.data;

        await axios.put(
            `https://discord.com/api/guilds/${process.env.GUILD_ID}/members/${user.id}`,
            { access_token },
            {
                headers: {
                    Authorization: `Bot ${process.env.TOKEN}`,
                    'Content-Type': 'application/json'
                }
            }
        );

        const guild = await client.guilds.fetch(process.env.GUILD_ID);
        const member = await guild.members.fetch(user.id);
        await member.roles.add(process.env.VERIFIED_ROLE_ID);
        // ===== LOG EMBED =====

const logChannel = await client.channels.fetch(process.env.LOG_CHANNEL_ID);

const createdAt = `<t:${Math.floor(new Date(user.created_at).getTime() / 1000)}:F>`;

const logEmbed = new EmbedBuilder()
    .setTitle("✅ Novo Usuário Verificado")
    .setColor(0x00ff88)
    .setThumbnail(`https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.png`)
    .addFields(
        { name: "👤 Usuário", value: `<@${user.id}>`, inline: true },
        { name: "🆔 Username", value: user.username, inline: true },
        { name: "📛 Nome de Exibição", value: member.displayName, inline: true },
    )
    .setFooter({ text: "Hypex Community • Sistema de Verificação" })
    .setTimestamp();

await logChannel.send({
    content: `<@${user.id}> foi verificado!`,
    embeds: [logEmbed]
});

        salvarUsuario(user.id);

        res.send(`
<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Verificando...</title>
<style>
body{
background:#0d1117;
display:flex;
justify-content:center;
align-items:center;
height:100vh;
margin:0;
font-family:'Segoe UI',sans-serif;
color:white;
}
.card{
background:#161b22;
padding:50px;
border-radius:20px;
text-align:center;
width:420px;
box-shadow:0 0 40px rgba(0,102,255,0.3);
}
.loader{
border:4px solid #1f2937;
border-top:4px solid #007bff;
border-radius:50%;
width:45px;
height:45px;
margin:20px auto;
animation:spin 1s linear infinite;
}
@keyframes spin{to{transform:rotate(360deg);}}
.btn{
display:inline-block;
padding:14px 25px;
border-radius:10px;
font-weight:bold;
text-decoration:none;
background:linear-gradient(90deg,#007bff,#0044ff);
color:white;
margin-top:20px;
}
</style>
</head>
<body>
<div class="card">
<div id="loading">
<h1>Verificando...</h1>
<p>Aguarde enquanto validamos sua conta.</p>
<div class="loader"></div>
</div>
<div id="done" style="display:none;">
<h1>✅ Verificado com sucesso!</h1>
<p>Seu acesso foi liberado no servidor.</p>
<a href="https://discord.com/app" class="btn">Voltar ao Discord</a>
</div>
</div>
<script>
setTimeout(()=>{
document.getElementById("loading").style.display="none";
document.getElementById("done").style.display="block";
},5500);
</script>
</body>
</html>
        `);

    } catch (err) {
        console.error(err.response?.data || err);
        res.send("Erro na verificação.");
    }
});

console.log("Tentando logar...");
client.login(process.env.TOKEN);

app.listen(process.env.PORT, () => {
    console.log("Servidor rodando na porta " + process.env.PORT);
});