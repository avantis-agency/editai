# EditAi: o vídeo curto que segura a atenção, editado no seu computador. Grátis.

Você grava. O EditAi corta as pausas e os erros, legenda palavra por palavra, põe música, encaixa o B-roll, confere se o texto não some atrás dos botões do Reels e te entrega o MP4 pronto para postar. Você só pede ajustes em português.

**Grátis. Roda no seu computador. Sem chave de API para editar.**

```bash
npx squads add avantis-agency/editai/editai -y
```

[Português](#português) · [English](#english)

---

## Português

### Editar vídeo curto come o seu dia

Um Reels de 40 segundos que prende a atenção dá horas de timeline: ouvir o take inteiro para tirar cada pausa, cada "ãh", cada frase repetida; transcrever e sincronizar a legenda palavra por palavra; caçar uma música que não dê problema de direitos; achar o segundo certo para o B-roll; e, no fim, descobrir que a headline ficou escondida atrás da barra do TikTok. Quem posta todo dia, ou edita para vários clientes, não tem esse tempo.

O **EditAi** é um squad do Nirvana-OS que faz esse trabalho por você, no seu computador. Você manda o material e diz o que quer. Ele devolve o MP4 editado, com o relatório do que mediu, e abre um mini editor para você pedir ajustes em português.

### Para quem é

- **Criador de conteúdo** que grava falando para a câmera e quer publicar todo dia sem passar a noite editando.
- **Social media e agência** que editam para vários clientes, cada um com o seu estilo salvo.
- **Negócio local** (clínica, restaurante, loja, imobiliária) que grava no celular e quer vídeo com cara de profissional.
- **Igreja e professor** que precisam do vídeo inteiro, sem corte nenhum, com legenda e boa leitura na vertical.

Há perfis de partida para saúde e bem-estar, negócio local, infoproduto, e-commerce, imobiliário, marca pessoal e igreja.

**Não é para quem** quer transmissão ao vivo, avatar em tempo real ou quem escreva o roteiro: o EditAi edita o que você gravou.

### O que você recebe

- **Corte medido e limpeza:** pausas, respirações, erros, falsos começos e repetições saem, com as bordas medidas na forma de onda. Uma frase repetida de propósito fica. Dá para pedir "cabe em 30 segundos".
- **Legenda palavra por palavra,** branca com sombra suave, na fonte que você escolher, sem os vícios de fala e escondida nas pausas. Exporta SRT e VTT.
- **Headline** fixa ou só nos primeiros segundos.
- **9:16 e 16:9,** ou a proporção em que o vídeo foi gravado.
- **Reframe que segue o rosto:** uma gravação deitada vira vertical com a pessoa sempre no quadro.
- **Modo contínuo,** para pregação, aula ou qualquer vídeo que precisa passar inteiro: nenhuma pausa removida, nenhum zoom, com prova de que não houve corte.
- **B-roll automático:** a foto ou o vídeo do cliente entra quando a fala cita o assunto, e cards animados aparecem quando a fala diz um preço, um número, uma lista ou uma oferta.
- **Música e efeitos CC0** escolhidos pelo clima, com a música abaixando sozinha sob a voz.
- **Copiar o estilo de um vídeo de referência:** ritmo, zoom, posição do texto, legenda e volume da música viram um perfil que vale para os seus vídeos.
- **Briefing guiado:** ele pergunta só o que falta (de 0 a 5 perguntas, clicáveis no Claude Code), mostra o plano e pergunta "Posso editar?". O perfil de cada cliente fica salvo.
- **Mini editor com prévia,** no navegador: em **Você pede** você escreve "tira essa pausa" ou "legenda maior", e em **A IA edita** aparece o que foi feito, com prévia e desfazer.
- **Lote:** vários ganchos de texto ou vários vídeos falados de uma vez.
- **Sem API paga para editar:** quem atende os pedidos do mini editor é o agente que você já usa (Claude Code ou Codex).

Também vêm os pipelines de geração de vídeo com IA herdados do `nirvana-video-creator`, que terminam no mesmo passe de edição. Esses, sim, pedem as chaves dos serviços de geração.

### Antes e depois

| Etapa | Editando na mão | Com o EditAi |
|---|---|---|
| Pausas e erros | ouvir o take inteiro e cortar um por um | corte medido na forma de onda, com a lista do que saiu e por quê |
| Legenda | transcrever, corrigir e sincronizar palavra por palavra | transcrição local, palavra por palavra, já sincronizada e sem vícios |
| Texto na tela | posicionar no olho e torcer para não cair atrás dos botões | posição medida contra as áreas seguras de Reels, TikTok e Shorts |
| B-roll | procurar a imagem e achar o segundo certo | a mídia do cliente entra na palavra citada; os cards saem da própria fala |
| Música | escolher, baixar e ajustar o volume trecho a trecho | biblioteca CC0 por clima, abaixando sob a voz, mix em -14 LUFS |
| Outro formato | refazer a edição para 16:9 ou 9:16 | pedir o outro formato; na vertical, o reframe segue o rosto |
| Ajustes | voltar ao programa de edição | escrever o pedido no mini editor e ver a prévia |
| Conferência final | assistir de novo e confiar no olho | relatório de QA com o que passou e o que precisa de atenção |

### Prova: o que você confere antes de confiar

- **Medido, não no olho.** Cada vídeo sai com um relatório de QA: a caixa real do texto conferida contra as áreas seguras de cada plataforma, o tamanho e o tempo de leitura do texto, o áudio em -14 LUFS, o codec e o fps. O que não passou aparece escrito.
- **Mesmo pedido, mesmo vídeo.** A edição vira um spec JSON; o mesmo spec renderiza os mesmos bytes.
- **Código aberto para conferir.** Todo o código está em [github.com/avantis-agency/editai](https://github.com/avantis-agency/editai), com o histórico de cada versão no `CHANGELOG.md` (da 2.0.0 até esta 2.5.1).
- **Validado pelo squads.sh:** status SAFE, 100 de 100, nas seis categorias da validação do marketplace.
- **Testado em edições reais** no Windows 10 e no macOS.
- **Sem pegadinha de direitos.** Música e efeitos CC0 com autor e fonte de cada item; fontes Anton e Inter sob SIL OFL 1.1.

### Instalar (uma vez só, em 4 passos)

Você precisa do Nirvana-OS (quem é do Genesis Circle já tem), do Node.js (para o `npx`), do Bun e do ffmpeg. Para a legenda automática, o `setup` também usa Python, uv e git; se algum faltar, ele mostra o comando para instalar e para, sem mexer em nada do sistema.

**1. Instale o que falta (pule o que você já tem).** Feche e abra o terminal depois.

Windows (PowerShell):

```powershell
winget install OpenJS.NodeJS.LTS
powershell -c "irm bun.sh/install.ps1 | iex"
winget install Gyan.FFmpeg
```

macOS (Terminal):

```bash
brew install node ffmpeg
curl -fsSL https://bun.sh/install | bash
```

**2. Baixe o EditAi.** Ele vai para a pasta `squads/editai` dentro da sua pasta de usuário.

```bash
cd ~
npx squads add avantis-agency/editai/editai -y
```

**3. Prepare.** O `setup` repara as fontes e os áudios (a CLI `squads` grava tudo como texto e estraga esses arquivos; o setup baixa de novo só o que chegou estragado, conferido pelo SHA-256), instala o transcritor local da legenda (na primeira vez baixa o modelo de fala, cerca de 1,6 GB; depois funciona sem internet) e termina com o `doctor`, que mostra o que está pronto.

```bash
cd ~/squads/editai
bun lib/edit-engine/cli.ts setup
```

**4. Ative no Nirvana.**

```bash
nrv validate squad editai --fix
nrv activate editai
```

Pronto. Para conferir a qualquer momento: `bun lib/edit-engine/cli.ts doctor` (dentro de `~/squads/editai`). Linha com **ok** está pronta; linha com **FALTA** traz embaixo o comando que resolve.

#### Se algo travar

| O que aparece | O que fazer |
|---|---|
| `No squad.yaml found at "editai"` | Você pegou a versão antiga do pacote. Rode o passo 2 de novo: a 2.5.1 corrigiu isso. |
| `FALTA ffmpeg` no `doctor` | Instale o ffmpeg (passo 1), feche e abra o terminal e rode o `doctor` de novo. |
| `binary files: ... differ from the release` | Rode `bun lib/edit-engine/cli.ts setup`: ele baixa de novo só esses arquivos. |
| `bun` ou `npx` não é reconhecido | Feche e abra o terminal depois do passo 1. |
| No Windows, o transcritor não instala | Ligue o Modo de Desenvolvedor (Configurações > Privacidade e segurança > Para desenvolvedores) e rode o `setup` de novo. Detalhes em `references/windows-transcritor.md`. |

**Baixou pelo botão ".zip" do squads.sh?** Esse zip traz só os arquivos de texto (`.md`, `.json`, `.yaml`): o marketplace não guarda código, fontes nem áudios. Use o comando do passo 2 ou baixe o pacote completo, com todos os arquivos, na release do GitHub: [github.com/avantis-agency/editai/releases/latest](https://github.com/avantis-agency/editai/releases/latest). Descompacte a pasta `editai` dentro de `~/squads/` e siga do passo 3.

### Primeiro vídeo em 3 passos

1. **Peça no chat do Claude Code,** com o arquivo: "edita esse vídeo pro Reels" e o caminho do vídeo.
2. **Responda ao briefing.** No máximo 5 perguntas. Ele mostra o plano e pergunta "Posso editar?".
3. **Ajuste e finalize no mini editor.** Peça o que quiser mudar em **Você pede**, aprove a prévia e clique em **Finalizar**: o MP4 vai para a pasta Downloads depois do QA.

O perfil do cliente e o estilo ficam salvos na pasta do seu projeto, então o próximo vídeo desse cliente já sai no mesmo estilo.

### Como funciona por dentro

```text
material + o que você pediu
   |
   v
briefing guiado ........ pergunta só o que falta e mostra o plano
   |
   v
corte medido ........... limpa pausas, erros e repetições
   |
   v
edit spec (JSON) ....... template, legenda, headline, música, B-roll
   |
   v
render ................. ffmpeg + libass, no seu computador
   |
   v
QA medido .............. áreas seguras, tamanho do texto, -14 LUFS
   |
   v
mini editor ............ Você pede / A IA edita, prévia, aprovar
   |
   v
MP4 final na pasta Downloads
```

### Compatibilidade

- **Testado no Windows 10 e no macOS,** em edições reais.
- **Linux:** o código é multiplataforma, mas ainda não foi testado lá.
- **Runtime:** testado no Claude Code. No Codex, os comandos do motor funcionam iguais, e o briefing vem como lista numerada em vez de perguntas clicáveis.

### Créditos e licenças

- Música e efeitos: CC0, com autor e fonte de cada item em `assets/music/CREDITS.md` e `assets/sfx/CREDITS.md`.
- Fontes Anton e Inter: SIL OFL 1.1 (`assets/fonts/`).
- O mini editor adapta código aberto sob licença MIT; os avisos de copyright estão nos arquivos de `lib/edit-engine/preview/`.
- Deriva do `nirvana-video-creator` 6.0.0, de Luiz Gustavo Vieira Rodrigues (gutomec), por white label.

### Documentação técnica

- `references/guia-tecnico.md`: todos os comandos, o B-roll, o corte medido, o modo contínuo, a legenda, o mini editor, o editor com IA, o estilo de referência, o Concat, a biblioteca completa e o uso no Codex.
- `references/windows-transcritor.md`: o que o setup confere no Windows.
- `CHANGELOG.md`: o que mudou em cada versão.

### Baixe agora

É grátis, instala em 4 passos e o seu próximo Reels já pode sair editado por ele.

```bash
npx squads add avantis-agency/editai/editai -y
```

---

## English

Editing a short video that holds attention takes hours: cutting pauses and mistakes, captioning word by word, finding the music, fitting B-roll, checking that the text does not hide behind the Reels interface. **EditAi** does that work on your computer. You send the footage and say what you want; it returns the edited MP4 with a report of what it measured, and opens a mini editor where you ask for changes in plain words.

The name comes from the Portuguese "edita aí" ("go ahead, edit it") and from "Edit AI". It is a free Nirvana-OS squad, version 2.5.1.

### Who it is for

- **Creators** who talk to the camera and want to post every day without a night on the timeline.
- **Social media managers and agencies** editing for several clients, each with a saved style.
- **Local businesses** (clinic, restaurant, shop, real estate) that record on a phone and want a professional-looking video.

It fits any niche. Starting profiles cover health and wellness, local business, online courses, e-commerce, real estate, personal brand and church.

### What it does

- **Measured cut and cleanup:** pauses, breaths, mistakes, false starts and repetitions go, with edges measured on the waveform. A sentence repeated on purpose stays.
- **Word-by-word captions,** without filler words (uh, um), hidden during pauses.
- **Headline,** fixed or only in the first seconds.
- **9:16 and 16:9,** or the aspect the video was recorded in.
- **Continuous mode,** for a sermon, a lesson or any video that must play whole, with no cuts.
- **Automatic B-roll:** the client's photo or video comes in when the speech names it, and animated cards appear when the speech says a price, a number, a list or an offer.
- **CC0 music and sound effects** picked by mood, with the music ducking under the voice.
- **Reframe that follows the face:** a landscape recording becomes vertical with the person always in frame.
- **Mini editor with preview,** in the browser: in **Você pede** ("you ask") you type "remove this pause" or "bigger captions", and **A IA edita** ("the AI edits") shows what was done, with a preview and undo.
- **Copy the style of a reference video:** pace, zoom, text position, captions and music level become a profile applied to your videos.
- **Guided briefing:** it asks only what is missing (0 to 5 questions), shows the plan and asks before editing.
- **Measured QA:** text is checked against each platform's safe zones and the audio ends at -14 LUFS.
- **No API key to edit:** the mini editor's requests are served by the agent you already use (Claude Code or Codex).

It also keeps the AI video generation pipelines inherited from `nirvana-video-creator`, which end in the same edit pass. Those do need the generation services' keys.

### Before and after

| Step | Editing by hand | With EditAi |
|---|---|---|
| Pauses and mistakes | listen to the whole take and cut one by one | cut measured on the waveform, with a list of what came out and why |
| Captions | transcribe, fix and sync word by word | local transcription, word by word, already in sync and without fillers |
| On-screen text | place it by eye and hope it misses the buttons | position measured against the Reels, TikTok and Shorts safe zones |
| B-roll | search for the image and find the right second | client media comes in on the word that names it; cards come from the speech |
| Music | pick, download and set the level stretch by stretch | CC0 library by mood, ducked under the voice, mixed at -14 LUFS |
| Another format | redo the edit for 16:9 or 9:16 | ask for the other format; in vertical, the reframe follows the face |
| Changes | go back to the editing program | type the request in the mini editor and watch the preview |
| Final check | watch again and trust your eye | QA report with what passed and what needs attention |

### How it works

```text
footage + what you asked for
   |
   v
guided briefing ........ asks only what is missing, shows the plan
   |
   v
measured cut ........... removes pauses, mistakes and repetitions
   |
   v
edit spec (JSON) ....... template, captions, headline, music, B-roll
   |
   v
render ................. ffmpeg + libass, on your computer
   |
   v
measured QA ............ safe zones, text size, -14 LUFS
   |
   v
mini editor ............ you ask / the AI edits, preview, approve
   |
   v
final MP4 in Downloads
```

### Install

You need Node.js (for `npx`), Bun and ffmpeg with libass. Automatic captions also need Python, uv and git; `setup` checks them and says how to install what is missing.

```bash
cd ~
npx squads add avantis-agency/editai/editai -y
cd ~/squads/editai
bun lib/edit-engine/cli.ts setup
nrv validate squad editai --fix
nrv activate editai
```

`npx squads add` installs into `~/squads/editai`. `setup` does three things:

1. **Checks every font, music track and effect in the package.** The `squads` CLI writes every file as text, which damages fonts and audio. Setup downloads again only what arrived damaged: first from this pack's public repository at the tag of the installed version, then from the pinned public source of each file, always checked by SHA-256. Running it again downloads nothing.
2. **Prepares the local transcriber,** which handles automatic captions, the style meter, the B-roll cards and the measured cut. The first time it downloads the speech model (about 1.6 GB); after that everything works offline. Setup never changes system settings: on Windows it checks Developer Mode and explains how to turn it on.
3. **Runs `doctor`** and prints a summary of what is ready.

`nrv validate squad editai --fix` rebuilds a Nirvana file that the `squads` CLI does not copy.

**The ".zip" button on squads.sh** brings only the text files (`.md`, `.json`, `.yaml`): the marketplace does not store code, fonts or audio. Use the command above, or download the complete package (every file, fonts and audio included) from the GitHub release: https://github.com/avantis-agency/editai/releases/latest

### First use in 3 steps

1. **Ask in the chat,** with the file: "edit this video for Reels" (with the video's path).
2. **Answer the briefing.** At most 5 questions, clickable in Claude Code. It shows the plan and asks before editing.
3. **Adjust and finish in the mini editor.** Ask for any change in **Você pede**, approve the preview and click **Finalizar**: the MP4 goes to Downloads after the QA.

The client profile and the style are saved in your project folder, so the next video for that client comes out in the same style.

### Compatibility

- **Tested on Windows 10 and macOS,** on real edits.
- **Linux:** the code is cross-platform but has not been tested there yet.
- **Runtime:** tested on Claude Code. On Codex the engine commands work the same, and the briefing comes as a numbered list instead of clickable questions.

### Credits and licenses

- Music and sound effects: CC0, with the author and source of each item in `assets/music/CREDITS.md` and `assets/sfx/CREDITS.md`.
- Fonts Anton and Inter: SIL OFL 1.1 (`assets/fonts/`).
- The mini editor adapts open-source code under the MIT license; the copyright notices are in the files of `lib/edit-engine/preview/`.
- Derived from `nirvana-video-creator` 6.0.0 by Luiz Gustavo Vieira Rodrigues (gutomec), as a white label.

### What it does not do

Live streaming, real-time avatars, writing the script hooks, and fetching music from outside its CC0 library.

### Technical documentation

- `references/guia-tecnico.md`: every command, B-roll, the measured cut, continuous mode, captions, the mini editor, the AI editor, reference style, Concat, the full library and use on Codex.
- `references/windows-transcritor.md`: what setup checks on Windows.
- `CHANGELOG.md`: what changed in each version.
