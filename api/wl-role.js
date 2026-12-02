const WL_ANNOUNCE_CHANNEL_ID = '1577473315302416556';
const STAFF_NOTIFY_CHANNEL_ID = '1577477467289944156';
const STAFF_PING_ROLE_ID = '1577478141272653865';

export default async function handler(req, res) {
    if (req.method !== 'POST') {
        return res.status(405).json({ error: 'Použij POST' });
    }

    const { userId, action = 'approved', type = 'wl', details = null, reason = '' } = req.body || {};
    if (!userId || !/^\d{17,20}$/.test(userId)) {
        return res.status(400).json({ error: 'Neplatné Discord ID hráče' });
    }

    const token = process.env.DISCORD_BOT_TOKEN;
    const guildId = process.env.DISCORD_GUILD_ID;
    const roleId = process.env.DISCORD_WL_ROLE_ID;

    if (!token) {
        return res.status(500).json({ error: 'Ve Vercelu chybí DISCORD_BOT_TOKEN' });
    }

    // 0. NOTIFIKACE DO STAFF KANÁLU PŘI NOVÉ ŽÁDOSTI (WL / NÁBOR)
    if (action === 'new_app') {
        const isWl = type === 'wl';
        const staffEmbed = {
            title: isWl ? '📩 Nová Whitelist žádost' : '📩 Nová přihláška do týmu',
            description: isWl
                ? `Hráč <@${userId}> (**${details?.username || 'Neznámý'}**) právě odeslal novou žádost o Whitelist.\n\n**Věk:** ${details?.age || '-'}\n**Hodiny na FiveM:** ${details?.hours || '-'}\n\n🔗 [Otevřít Staff Panel](https://nyxroleplay.vercel.app/admin.html)`
                : `Uchazeč <@${userId}> (**${details?.username || 'Neznámý'}**) právě odeslal přihlášku do týmu.\n\n**Pozice:** ${details?.role || '-'}\n**Věk:** ${details?.age || '-'}\n\n🔗 [Otevřít Staff Panel](https://nyxroleplay.vercel.app/admin.html)`,
            color: 0xffffff,
            footer: { text: 'NYX RP • Nová žádost' }
        };

        let staffSent = false;
        try {
            const staffRes = await fetch(
                `https://discord.com/api/v10/channels/${STAFF_NOTIFY_CHANNEL_ID}/messages`,
                {
                    method: 'POST',
                    headers: { Authorization: `Bot ${token}`, 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        content: `<@&${STAFF_PING_ROLE_ID}>`,
                        embeds: [staffEmbed],
                        allowed_mentions: { roles: [STAFF_PING_ROLE_ID], users: [userId] }
                    })
                }
            );
            staffSent = staffRes.ok;
        } catch (e) {}

        return res.status(200).json({ success: staffSent, staffSent });
    }

    let roleAdded = false;
    let roleError = null;

    // 1. Nahození WL role při schválení Whitelistu
    if (type === 'wl' && action === 'approved') {
        if (!guildId || !roleId) {
            roleError = 'Chybí DISCORD_GUILD_ID nebo DISCORD_WL_ROLE_ID';
        } else {
            try {
                const roleRes = await fetch(
                    `https://discord.com/api/v10/guilds/${guildId}/members/${userId}/roles/${roleId}`,
                    {
                        method: 'PUT',
                        headers: { Authorization: `Bot ${token}`, 'Content-Type': 'application/json' }
                    }
                );
                if (roleRes.status === 204 || roleRes.ok) {
                    roleAdded = true;
                } else {
                    const errData = await roleRes.json().catch(() => ({}));
                    roleError = errData.message || 'Nepodařilo se nahodit roli';
                }
            } catch (e) {
                roleError = 'Chyba při přidávání role';
            }
        }
    }

    // 2. Oznámení s embedem do WL kanálu (označení jen uvnitř zprávy)
    let channelSent = false;
    if (type === 'wl' && (action === 'approved' || action === 'rejected') && WL_ANNOUNCE_CHANNEL_ID) {
        const channelEmbed = action === 'approved'
            ? {
                title: '✅ Whitelist SCHVÁLEN!',
                description: `Gratulujeme! <@${userId}> prošel whitelistem na **NYX RP** a na Discordu mu byla automaticky nahozena role **Whitelist**.`,
                color: 0x22c55e,
                footer: { text: 'NYX RP • Automatická notifikace' }
            }
            : {
                title: '❌ Whitelist ZAMÍTNUT',
                description: `<@${userId}> bohužel neprošel whitelistem na **NYX RP**. Zkontroluj si pravidla a můžeš to zkusit znovu za **24 hodin**.`,
                color: 0xef4444,
                footer: { text: 'NYX RP • Automatická notifikace' }
            };

        try {
            const chanRes = await fetch(
                `https://discord.com/api/v10/channels/${WL_ANNOUNCE_CHANNEL_ID}/messages`,
                {
                    method: 'POST',
                    headers: { Authorization: `Bot ${token}`, 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        embeds: [channelEmbed],
                        allowed_mentions: { users: [userId] }
                    })
                }
            );
            channelSent = chanRes.ok;
        } catch (e) {}
    }

    // 3. Odeslání DM zprávy hráči (včetně důvodu zamítnutí)
    let dmSent = false;
    const cleanReason = String(reason || '').trim();
    try {
        const dmChannelRes = await fetch('https://discord.com/api/v10/users/@me/channels', {
            method: 'POST',
            headers: { Authorization: `Bot ${token}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({ recipient_id: userId })
        });

        if (dmChannelRes.ok) {
            const dmChannel = await dmChannelRes.json();
            const isWl = type === 'wl';
            let embed = {};

            if (action === 'approved') {
                embed = {
                    title: isWl ? '✅ Whitelist SCHVÁLEN!' : '✅ Přihláška do týmu SCHVÁLENA!',
                    description: isWl
                        ? 'Gratulujeme! Tvá žádost o Whitelist na **NYX RP** byla schválena a na Discordu ti byla automaticky nahozena role **Whitelist**.'
                        : 'Gratulujeme! Tvá přihláška do týmu **NYX RP** byla schválena. Vedení se s tebou brzy spojí.',
                    color: 0x22c55e,
                    footer: { text: 'NYX RP • Automatická notifikace' }
                };
            } else if (action === 'rejected') {
                const reasonText = cleanReason ? `\n\n**Důvod zamítnutí:**\n${cleanReason}` : '';
                embed = {
                    title: isWl ? '❌ Whitelist ZAMÍTNUT' : '❌ Přihláška do týmu ZAMÍTNUTA',
                    description: (isWl
                        ? 'Tvá žádost o Whitelist na **NYX RP** byla bohužel zamítnuta. Zkontroluj si pravidla a můžeš to zkusit znovu za **24 hodin**.'
                        : 'Tvá přihláška do týmu **NYX RP** byla bohužel zamítnuta. Děkujeme za zájem.') + reasonText,
                    color: 0xef4444,
                    footer: { text: 'NYX RP • Automatická notifikace' }
                };
            } else if (action === 'interview') {
                const dateStr = details?.date ? new Date(details.date).toLocaleDateString('cs-CZ') : '-';
                embed = {
                    title: isWl ? '📅 Pozvánka na Whitelist pohovor' : '📅 Pozvánka na pohovor do týmu',
                    description: `Byl jsi pozván na pohovor na **NYX RP**!\n\n**Datum:** ${dateStr}\n**Čas:** ${details?.time || '-'}\n**Místo:** ${details?.location || 'Discord'}${details?.note ? `\n**Pokyny:** ${details.note}` : ''}`,
                    color: 0xffffff,
                    footer: { text: 'NYX RP • Automatická notifikace' }
                };
            }

            const msgRes = await fetch(`https://discord.com/api/v10/channels/${dmChannel.id}/messages`, {
                method: 'POST',
                headers: { Authorization: `Bot ${token}`, 'Content-Type': 'application/json' },
                body: JSON.stringify({ embeds: [embed] })
            });
            dmSent = msgRes.ok;
        }
    } catch (e) {}

    return res.status(200).json({ success: !roleError, roleAdded, channelSent, dmSent, error: roleError });
}
