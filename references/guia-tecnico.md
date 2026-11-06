# EditAi: guia técnico / technical guide

Referência completa dos comandos e das opções do motor. A página de venda e a instalação estão no `README.md`; os cuidados do Windows com o transcritor local, em `references/windows-transcritor.md`.

Full reference of the engine's commands and options. The product page and the install steps are in `README.md`; the Windows notes on the local transcriber are in `references/windows-transcritor.md`.

[Português](#português) · [English](#english)

## Português

### Os comandos mais usados

```bash
bun lib/edit-engine/cli.ts setup                                      # repara binários, prepara o transcritor local, roda o doctor
bun lib/edit-engine/cli.ts doctor                                     # confere a máquina
export EDITAI_MEDIA="/caminho/dos/seus/clipes"
bun lib/edit-engine/cli.ts from-template this-vs-that examples/this-vs-that.slots.json vs.plan.spec.json
bun lib/edit-engine/cli.ts render vs.plan.spec.json vs.mp4            # grava vs.spec.json, vs.png e o MP4
bun lib/edit-engine/cli.ts qa vs.spec.json vs.mp4                     # QA medido: PASS, CONCERNS ou FAIL
bun lib/edit-engine/cli.ts th-batch examples/talking-head-batch.json  # N talking heads, cada um com spec, QA e prévia conferida (EDITAI_MEDIA e EDITAI_OUT)
bun lib/edit-engine/cli.ts batch meu-lote.json                        # ganchos só com texto, um MP4 por gancho
bun lib/edit-engine/cli.ts preview vs.spec.json --open --final-name "Cliente - vs - final"
bun lib/edit-engine/cli.ts apply-feedback vs.spec.json vs.feedback.json   # aplica uma revisão sem o mini editor
bun lib/edit-engine/cli.ts agent-inbox vs.spec.json --wait            # editor com IA: o próximo pedido para o seu agente, em JSON
bun lib/edit-engine/cli.ts edit-op vs.spec.json op.json               # o agente aplica operações do conjunto fechado
bun lib/edit-engine/cli.ts agent-reply vs.spec.json p3 --status feito --message "Zoom em 00:03.6"
```

Outros: `cut`, `audio-check`, `subtitles` e `reframe` (corte medido e vertical seguindo o rosto, abaixo), `broll-suggest` e `broll-render` (B-roll automático, abaixo), `library` (lista músicas e efeitos e marca o que é kit e o que falta baixar), `library pull`, `placeholder-screen`, `concat`, `transcribe`, `validate`, `sfx-synth`, `profiles`, `style-extract`, `style-check`. A lista completa está no topo de `lib/edit-engine/cli.ts`.

### B-roll automático

Num talking head, o EditAi põe B-roll sozinho: a foto ou o vídeo que o cliente mandou, na hora em que a coisa é citada, e cards animados quando a fala diz um número, um preço, uma lista, passos, uma oferta, uma virada ou um convite a comentar.

1. Ponha as fotos e vídeos do cliente em `<projeto>/editai/broll/`. O nome do arquivo já é etiqueta (`forno-a-lenha.mp4` casa com "forno"). Para outras palavras, um `broll.json` opcional na mesma pasta: `[{"arquivo": "forno.mp4", "palavras": ["forno", "pizza"]}]`. Acento e maiúscula não contam.
2. Use o template `talking-head-broll`, ou `"template": "talking-head-broll"` no lote do `th-batch` (que já roda o passo 3; veja `examples/talking-head-broll-batch.json`), ou acrescente `"broll": {"mode": "auto", "items": []}` a um spec.
3. Rode:

   ```bash
   bun lib/edit-engine/cli.ts broll-suggest video.plan.spec.json --project <pasta do projeto>   # grava video.broll.spec.json e lista o que entrou e o que ficou fora, com o motivo
   bun lib/edit-engine/cli.ts broll-render video.broll.spec.json                             # desenha os cards no cache do projeto (o render também faz)
   bun lib/edit-engine/cli.ts render video.broll.spec.json video.mp4
   bun lib/edit-engine/cli.ts qa video.spec.json video.mp4                                    # checks broll_* e a folha de contato video.broll-sheet.png
   ```

**Regras.** Nada nos 3 primeiros segundos nem nos 2,5 s finais. No máximo um item a cada 6 s, o que dá de 4 a 6 num vídeo de 45 a 60 s. Mídia real do cliente vence o card no mesmo trecho. Nunca sobre olhos e boca (medidos pelo `face_layout.py` do transcritor local, ou pelas `protect_regions` do spec), a headline, a legenda ou a interface das plataformas. O valor do card sai da fala: se o detector não leu o valor, o card não entra. Card que escreve as mesmas palavras da fala esconde a legenda só enquanto está na tela; contador e preço deixam a legenda, sobem ela para cima do card ou, se não houver lugar, também escondem. Um som por card, da biblioteca CC0. O QA bloqueia em `broll_hook_window`, `broll_face`, `broll_caption_overlap`, `broll_safe_zone`, `broll_quote` e `broll_provenance`.

**No mini editor**, a linha do tempo ganha a faixa B-roll e três comandos rápidos: "tira esse b-roll", "põe um card aqui" (vira um ponto marcado, que o transcritor local transforma em card com a frase dita ali na próxima prévia) e "b-roll mais curto".

**O que vem do transcritor local**, por subprocesso e sem copiar nada: achar os momentos (`suggest_visuals.py`), desenhar os cards (`render_visuals.py`, `.mov` com transparência no cache `<projeto>/editai/cache/broll/`) e medir o rosto (`face_layout.py`). **O resto é do EditAi:** spec, render, QA, regras, mídia do cliente, mini editor, template e catálogo de ganchos.

**Sem o transcritor local**, ou com uma versão não fixada no Windows, o `broll-suggest` sai com código 3, só a mídia da pasta entra e o vídeo renderiza com os ganchos de sempre; o `doctor` mostra "B-roll de cards: indisponível". Sem a pasta de mídia, só cards. Com `"mode": "off"`, o render é o mesmo de antes, byte a byte.

**Limites conhecidos.** Os detectores do transcritor local foram escritos para português: em inglês eles quase não acham momentos sozinhos (na fala de teste não acharam nenhum), então peça "põe um card aqui" onde quiser um card. Alguns rótulos fixos dos cards vêm em inglês do transcritor local ("only", "What you receive"); com fala em português o EditAi troca por "apenas" e "Você recebe". Num selfie com o rosto no centro, uma lista longa pode não caber entre o rosto e a borda de baixo da tela; ela fica fora, com o motivo no relatório.

### Corte medido e limpeza padrão

Toda edição completa de fala gravada sai limpa sem você pedir: pausas longas, respirações, erros, falsos começos e repetições saem; palavra inteira, ritmo natural, pausa de propósito e o sentido ficam. Uma frase dita de novo logo em seguida, palavra por palavra, é ênfase e fica. Só o seu pedido muda isso ("mantém as pausas", "não corta nada").

```bash
bun lib/edit-engine/cli.ts audio-check bruto.mp4                     # ruído, clipping e eco antes de editar
bun lib/edit-engine/cli.ts cut <pasta das gravações> --project <pasta do projeto> --lang pt
#   --script fala.txt          a grafia certa, palavra por palavra (nunca acrescenta fala)
#   --fix "kiwifai=Kiwify"     o que o transcritor ouve errado
#   --pace natural|reverent    deixa uma pausa curta depois de frase (e de vírgula, no reverente)
#   --fit 45                   "caber em 45 segundos": tira primeiro as repetições, depois os desvios marcados, depois as pausas
#   --denoise auto             limpa o ruído de fundo da voz se o diagnóstico pedir (light ou strong também)
#   --plan plano.json          o que o agente decidiu: {"keep": [{"text": "..."}], "drop": [...], "optional": [...]}
```

Ele grava `<projeto>/editai/cut/<nome>/CORTE.md`, com o rascunho automático e o corte final lado a lado, o que saiu (com tempos e o porquê), as pausas mantidas e a prova: `verify_cut` (palavra cortada na junção, clique) e `audit_cut` (o corte retranscrito e comparado com a fala esperada). No lote do `th-batch`, o item recebe `"cut": "<pasta>/cut.json"` e o QA passa a bloquear qualquer silêncio de 0,25 s ou mais fora das pausas pedidas (`breaths_remaining`). Saída 3 = sem o transcritor local (os takes voltam a ser marcados à mão); saída 4 = não coube em N segundos (a lista de candidatos está no relatório).

Legenda em arquivo: `bun lib/edit-engine/cli.ts subtitles video.spec.json` grava `video.srt` e `video.vtt` com as mesmas palavras da legenda do vídeo e confere os dois. O `th-batch` já grava os dois ao lado de cada MP4.

### Gravação deitada em vertical, seguindo o rosto

Uma palestra, aula ou pregação gravada em 16:9 vira 9:16 com `"reframe": {"mode": "follow-face"}` no spec ou no item do lote. O rosto é medido 10 vezes por segundo (`track_faces.py` do transcritor local) e o quadro fica parado enquanto a pessoa balança perto do centro; quando ela anda de verdade, ele viaja com calma até onde ela assenta. A altura da gravação é inteira (o microfone na boca fica). Com `"layout": "band"`, a imagem desce e o topo vira uma faixa desfocada (ou de cor lisa, `"band_style": "solid"`) onde a headline fica longe da cabeça. O QA confere cada amostra do rosto dentro do corte (`reframe_face`); sem o transcritor local, o corte é central e o QA avisa.

### Vídeo deitado e sem cortes (ministração, culto)

Para pregação, ministração ou culto, o vídeo passa inteiro e contínuo, na proporção em que foi gravado. Nenhuma pausa, respiração ou repetição sai, e não há punch-in, zoom nem reframe. Esse modo vence a limpeza padrão, e o briefing liga sozinho quando a mensagem fala em ministração, pregação, culto, sermão, "sem cortes" ou "contínuo" (nicho `church-ministry`).

```bash
bun lib/edit-engine/cli.ts cut gravação.mp4 --continuous --project <pasta do projeto> --lang pt --script fala.txt --denoise auto
#   não corta nada: mede o início de cada palavra, aplica a grafia do roteiro e limpa o ruído se o diagnóstico pedir
```

No lote, o item recebe `"cut": "<cut.json>"` (ou `"cut": "none"` com os takes), `"canvas": "same-as-source"` (ou `"1920x1080"`) e `"hook_lines": []` para não ter headline. Num spec escrito à mão, `"cut": "none"` e `"canvas": "same-as-source"` fazem o mesmo. Os templates 9:16 não mudam: sem `canvas`, o vídeo sai em 1080x1920 como antes.

- **Áreas seguras do 16:9:** `youtube_16x9` (o player do YouTube: barra de progresso e controles embaixo, título em cima, 5% nas laterais) e `screen_16x9` (telão, projetor ou TV: fora dos 90% da área segura de título). Um canvas é medido só contra as plataformas da própria orientação.
- **Legenda no terço de baixo,** a 83% da altura, sem cobrir o rosto: o rosto é medido pelo transcritor local (`track_faces.py`) e vira a área protegida. QA `captions_lower_third`. Desde a 2.4.0 o nicho `church-ministry` põe a legenda no centro (veja abaixo).
- **Legenda uma palavra por vez** (`captions.preset: "word"`): branca, em negrito, com sombra preta suave (um halo desfocado e uma sombra levemente deslocada, sem contorno grosso), no tempo da fala. QA `caption_sync`: cada palavra entra no início dela, e o começo de cada frase fica a até 0,1 s da voz medida na forma de onda. O `caption_background` avisa quando o fundo atrás de uma palavra é claro.
- **Prova de que não há corte:** `continuous_take` (a fonte inteira, com a mesma duração, 0,1 s de folga) e `no_scene_cut` (o detector de cena `scdet` do ffmpeg não acha no vídeo um corte que a fonte não tem).
- **Fonte do usuário:** ponha o `.ttf` ou `.otf` em `<projeto>/fonts/` e use `"fonts": {"dir": "fonts"}` no lote. A família sai do próprio arquivo, a licença fica registrada como "fornecida pelo usuário" e a fonte é copiada só para a pasta de trabalho do render, nunca para dentro do squad. Enquanto o arquivo não chega, a legenda usa a substituta declarada (Inter Bold), o QA diz isso (`caption_font`) e o mesmo comando, rodado de novo, já pega a fonte.

### Legenda sem vícios, que some nas pausas e fica no centro (2.4.0)

Três opções do preset `word`. Só a legenda muda: o áudio e o vídeo continuam inteiros, sem corte.

```json
"captions": { "preset": "word", "drop_fillers": true, "hide_in_pauses": true, "position": "center" }
```

- **`drop_fillers`:** os vícios de fala saem da legenda e do SRT. Há duas listas por língua (`lib/edit-engine/captions.ts`, PT e EN; `captions.lang`, ou a língua adivinhada pelas palavras). As hesitações puras (ãh, éh, hum, hm / um, uh, er) saem sempre. As palavras que também são da frase (é, ou, o, né, tipo, oh, ah / like, so, well) nunca saem pela lista: "é" quase sempre é verbo. Uma delas só sai quando alguém ouviu e marcou `"filler": true` na palavra (com `filler_why`), ou quando o transcritor a escreveu como vogal arrastada ("éé"). `"filler": false` segura qualquer palavra. O que saiu fica em `captions.dropped`, com o motivo, e o QA `caption_fillers` lista.
- **Achar os vícios:** `cli.ts transcribe <vídeo> <saída> pt --hesitations` (ou `cut ... --continuous --hesitations`) transcreve de novo com um prompt inicial cheio de hesitações, para o Whisper escrevê-las em vez de limpar. Compare com a primeira transcrição e confira na onda o que nenhuma das duas escreveu.
- **`hide_in_pauses`:** a palavra só aparece enquanto está sendo dita. O render mede a voz (o mesmo envelope de 10 ms do `caption_sync`) e termina cada palavra onde começa uma pausa de 0,3 s ou mais, com 80 ms de folga. Uma palavra gramatical nunca fica sozinha na tela durante o silêncio. QA `caption_pauses`: nenhuma palavra dentro de uma pausa medida de 0,3 s ou mais, com 120 ms de folga nas bordas.
- **`position`:** `"center"` põe a legenda no meio da tela, na horizontal e na vertical; `"lower_third"` é o lugar da 2.3.0. QA `captions_center`. No 16:9 o rosto continua medido: se o centro cobrir o rosto em algum instante, só aquela palavra sobe ou desce o mínimo necessário (`captions.face_shifts`, nas notas do spec), e o QA `caption_face` confere palavra por palavra. No centro a palavra fica sobre a roupa, que costuma ser a parte mais clara do quadro, então o perfil deixa o halo da sombra um pouco mais forte (desfoque 7 a 90%, contra 6 a 85%). Num teste com gravação real, esse foi o mínimo que deixou todas as palavras acima de 4,5:1 no `caption_background`.
- **Padrão:** o perfil de estilo com o preset `word` liga `drop_fillers` e `hide_in_pauses`; o nicho `church-ministry` também põe `position: "center"`. Num spec sem esses campos, nada muda: o spec da 2.3.0 renderiza os mesmos bytes.
- O mini editor desenha a mesma coisa: a palavra some na pausa e acompanha o deslocamento pelo rosto.

### Música e efeitos sonoros

O índice tem 23 faixas CC0 em 6 climas (calm, chill-beat, emotional, groove, hiphop, upbeat) e 102 efeitos CC0 em 28 categorias, vindos de uma biblioteca pública CC0, com a licença lida item a item. Fonte, autor e licença de cada arquivo estão em `LICENSES.md` e `CREDITS.md` de `assets/music/` e `assets/sfx/`.

O kit inicial traz, em cada clima, a faixa padrão e a mais curta das outras, recodificadas em AAC 96 kbps, e 15 efeitos originais (os papéis `whoosh`, `hit` e `riser` entre eles). Depois do `library pull`, o motor usa o original de 320 kbps no lugar da versão do kit. No spec, a música se escolhe por clima e o efeito por nome:

```json
"audio": {
  "music": { "mood": "calm", "below_voice_db": 22 },
  "sfx": [{ "src": "@sfx:whoosh", "at": 2.5, "gain_db": -7, "hook": "whoosh", "anchor": true }]
}
```

Com voz, a música abaixa sozinha sob a fala (sidechain) e a mix fecha em -14 LUFS. O mesmo spec gera o mesmo arquivo, byte a byte.

### Mini editor

`preview` abre uma página local com duas abas. Na aba **Editor** o vídeo toca sem texto, e a página desenha a headline e a legenda por cima, no tempo do vídeo, com a mesma fonte, posição e animação do render. Por isso o que você muda aparece na hora:

- o texto da headline, se ela fica o vídeo todo ou só nos 3 primeiros segundos, e o tamanho (de 80 a 120 %);
- o estilo da legenda (palavra que cresce ou clássica);
- uma palavra da legenda: clique nela para corrigir ou para deixar em amarelo;
- música ligada ou desligada, o volume dela e o whoosh (o som muda só na prévia rápida).

O texto por cima é uma aproximação. Medido no talking head de regressão contra o render, o centro ficou a até 1 px e a largura a até 6 px (1,2 %). Os quatro botões grandes são estes:

- **Gerar prévia rápida** renderiza um rascunho 540x960 com tudo o que foi salvo (cortes, música, ganho e whoosh incluídos) e põe no player. Cada prévia vira um arquivo `-draftN`, nada é sobrescrito.
- **Aprovar** aprova o vídeo que está no player.
- **Finalizar** só fica ativo quando a versão aprovada tem as mudanças atuais. Ele gera o vídeo em 1080x1920, roda o QA completo e, se o QA não der FAIL, copia para `Downloads` com o nome do `--final-name` (ou um nome tirado do spec: `loja-vestido-v2` vira `Loja - vestido - final vN.mp4`), sem sobrescrever. Se der FAIL, a página diz o motivo em português e não copia.
- **Desfazer** volta a última mudança. A lista **Versões** mostra o original, as prévias e os finais, com "Ver" e "Voltar a esta".

Um render por vez; os botões ficam desligados enquanto ele roda, com barra de progresso. A aba **Linha do tempo** tem a onda, os takes, as marcações com nota livre (essas precisam do agente editor e vão para `pending-notes.md`) e o ajuste de borda de take. Tudo fica em `<nome>.feedback.json` e `<nome>.versions.json`, ao lado do spec.

A página escuta só em 127.0.0.1, exige token por sessão em toda gravação (os pedidos de render também), recusa pedidos de outros sites e serve só os vídeos da sessão. Ela nunca manda caminho: o servidor só renderiza o spec que foi aberto.

### Editor com IA: como ligar o seu agente

Na aba **Editor** tem uma caixa **Você pede** ao lado do vídeo e, embaixo, a linha do tempo em 5 faixas: **Vídeo** (miniaturas e takes), **Legenda** (blocos; clicar leva o cursor até ali), **Edição** (headline, zooms, punch-ins, efeitos), **B-roll** (cards e mídia do cliente, desde a 2.1.0) e **Áudio** (onda e barra da música). Arraste a régua para correr o vídeo e arraste numa faixa para selecionar um trecho. O pedido vai junto com o tempo do cursor e a seleção.

Os **comandos rápidos** saem na hora, feitos pelo próprio motor, sem IA: "tira essa pausa" (com o cursor no silêncio; com seleção, todas as pausas dela), "corta esse trecho", "legenda maior" ou "menor", "sobe a legenda", "headline maior", "legenda clássica" ou "bold", "headline fixa" ou "só no começo", "troca X por Y", "destaca X", "música mais alta", "mais baixa", "sem música", "tira o whoosh", "zoom aqui" e "desfaz". Valem em português ou inglês, com ou sem acento. A lista completa está no botão "O que eu posso pedir?". Cada pedido gera a prévia rápida sozinho e aparece em **A IA edita** com o status (na fila, aplicando, feito, precisa de você, não deu), a resposta curta e um **Desfazer** só dele.

O resto (por exemplo, "dá um zoom quando ela fala water e põe um som de pop") vai para uma fila, em `<nome>.requests.json`, e quem resolve é o agente que você já tem aberto. Não precisa de chave de API paga. O agente lê o pedido, muda o vídeo só por operações conferidas pelo motor (cortar, aparar take, zoom, punch-in, efeito da biblioteca, música, texto e estilo da legenda e da headline) e responde. Pedido ambíguo volta como **precisa de você**, com uma pergunta; você responde pelo botão Responder.

Abra o editor primeiro:

```bash
bun ~/squads/editai/lib/edit-engine/cli.ts preview <id>.spec.json --open
```

**No Claude Code**, peça na conversa:

> Fica de olho nos pedidos do editor deste vídeo: roda `bun ~/squads/editai/lib/edit-engine/cli.ts agent-inbox <id>.spec.json --wait --timeout 600` em segundo plano e, a cada pedido, siga as instruções do JSON.

O Claude Code avisa quando o comando termina, com o pedido em JSON. Ele aplica com `cli.ts edit-op <spec> op.json`, responde com `cli.ts agent-reply <spec> <id> --status feito --message "..."` e volta a esperar. Se passarem 10 minutos sem pedido, o comando sai com código 3 e é só rodar de novo.

**No Codex** (e em outros agentes de terminal), peça:

> Leia `~/squads/editai/tasks/serve-editor-requests.md` e atenda os pedidos do editor de `<id>.spec.json` em loop até eu dizer que acabou.

O Codex roda o mesmo `agent-inbox --wait` em primeiro plano. O comando fica parado até chegar um pedido, e o Codex repete depois de cada resposta. Quando o agente está esperando, a página mostra "Seu agente está ligado".

Segurança: o texto do pedido é só dado. O motor nunca executa nada que venha dele, e o agente é instruído a mudar o vídeo só por `edit-op`, que aceita um conjunto fechado de operações, sem caminho nem comando. O pedido tem no máximo 500 letras, a fila aceita até 10 pedidos esperando o agente, e as proteções da página continuam (127.0.0.1, token, Host, Origin, outro site). Os três comandos do agente falam com o editor aberto por uma pasta em `preview_cache/agent/`, sem token em arquivo.

### Briefing guiado

O agente `edit-briefing-guide` lê o que chegou e pergunta só o que falta, com "Outro" sempre aberto. As perguntas possíveis são destino, formato, clima, referência e legenda com headline. Mensagem completa (destino, formato e clima ditos) recebe no máximo 1 pergunta; um "edita esse vídeo" sozinho recebe até 5. No Claude Code as perguntas são clicáveis (`AskUserQuestion`). Nos outros runtimes viram uma lista numerada, respondida com "1=2, 2=1". Depois vem o plano curto (template, ritmo de corte, legenda, headline, música da biblioteca pelo clima, efeitos) e "Posso editar?".

Tudo fica na pasta do projeto, em `editai/`: `briefs/`, `profiles/<cliente>.json`, `styles/` e `references/`. Nunca dentro do squad, que recusa a própria pasta. Os perfis de partida por nicho estão em `templates/niches/`: saúde e bem-estar, negócio local, infoproduto e aulas, e-commerce, imobiliário, marca pessoal e, desde a 2.3.0, igreja e ministração (contínuo, proporção original, sem headline, legenda palavra por palavra). Nenhum cliente é padrão; há um perfil de exemplo em `examples/profiles/`.

### Copiar estilo de referência

```bash
bun lib/edit-engine/cli.ts style-extract referencia.mp4 --name estilo-x --project <pasta>   # ou link do TikTok/YouTube
bun lib/edit-engine/cli.ts style-apply <pasta>/editai/styles/estilo-x.style.json lote.json    # prévia rápida, final com QA, mini editor
```

O `style-extract` mede a linguagem de edição com o `measure_reference.py` do transcritor local, chamado por subprocesso e sem copiar nada dele. Ele mede o ritmo dos cortes, o zoom nos cortes, a posição e o tamanho do texto e da legenda, a headline, os efeitos nas viradas, a música e o volume dela, a paleta e o enquadramento. O resultado é um perfil JSON com a origem de cada valor e um relatório `.style.md` do que o motor **não** reproduz: fonte exata, cor e gradação, planos de B-roll, transições e animações especiais, ritmo mais calmo que o material. Fala, música, marca e pessoas da referência nunca entram.

No Windows, o transcritor local acha onde está o texto mas não lê as letras. Por isso o agente confere o perfil na folha de contato e registra cada correção em `review_notes` (`cli.ts style-check` valida). Links do TikTok e do YouTube passam pelo yt-dlp (opcional). Link do Instagram só passa com `APIFY_TOKEN` no ambiente; sem ele, mande o arquivo.

### Concat (opcional)

```bash
bun lib/edit-engine/cli.ts concat vs.spec.json --project-dir ~/concat-projetos --token-file ~/concat-token.txt
```

Com o Concat aberto e a API ligada (na tela Automação do Concat ou em `settings.json`), o comando monta um projeto. Os takes ficam cortados na trilha T1, a legenda vai como um título por grupo em T2, a headline em T3, a música em T4 e os efeitos numa quinta trilha. Depois ele reabre o projeto pela API para conferir. Para abrir, escolha o projeto na lista de recentes do Concat ou use "Abrir projeto". O comando também lista o que não vai (J-cut, ducking, animação da legenda); a API do Concat 0.2.7 não importa SRT.

Riscos, do teste de 17/10/2026: o instalador do Concat não é assinado; a API grava em qualquer lugar da sua pasta de usuário; a 0.2.7 não tem como desligar a atualização automática, e a página Version consulta o GitHub. O token é lido de arquivo ou de `CONCAT_TOKEN` e nunca é gravado.

### Biblioteca completa

O squad traz um kit inicial: 2 músicas por clima e 15 efeitos. O resto (os originais de 320 kbps das 23 músicas e mais 87 efeitos, cerca de 175 MB, tudo CC0) vem quando você quiser:

```bash
bun lib/edit-engine/cli.ts library pull            # ou --music, --sfx, --only <id>
```

Os arquivos vêm do repositório público da biblioteca, fixado num commit, cada um conferido pelo SHA-256, e vão para `~/.nirvana/cache/editai/`, nunca para dentro do squad. Sem internet ou sem o `pull`, tudo funciona com o kit.

### No Codex

O squads.sh marca o Nirvana no Codex como suporte parcial, e este squad só foi testado no Claude Code. O que não depende do runtime funciona igual, porque é Bun com ffmpeg rodando no terminal: `doctor`, `brief`, `render`, `qa`, `th-batch`, `style-extract`, `style-apply`, `preview` (o mini editor abre no navegador) e `library pull`. O briefing guiado sai como lista numerada, que você responde com `--answers "1=2, 2=1"`; as perguntas clicáveis (`AskUserQuestion`) existem só no Claude Code. No chat do Codex, peça pelo Nirvana como de costume ("via nirvana, edita esse vídeo da clínica pro Reels"). Se o pedido não chegar ao squad, peça direto: "leia `~/squads/editai/agents/edit-briefing-guide.md` e siga". Não foram testados no Codex: o despacho pelo harness do Nirvana, o limite de turnos por agente e os pipelines de geração com IA.

---

## English

### Main commands

`setup` (repairs damaged binaries, prepares the local transcriber, runs `doctor`), `doctor`, `from-template` → `render` → `qa`, `broll-suggest` → `broll-render` for automatic B-roll, `th-batch examples/talking-head-batch.json` (`EDITAI_MEDIA` and `EDITAI_OUT` set), `batch my-batch.json` for text-only hooks, `preview <spec> --open [--final-name "Name"] [--downloads DIR]`, `apply-feedback <spec> <feedback>`, and for the AI editor `agent-inbox <spec> [--wait]`, `edit-op <spec> <op.json>`, `agent-reply <spec> <id> --status ... --message ...`. Also `library`, `library pull`, `placeholder-screen`, `concat`, `transcribe`, `validate`, `sfx-synth`, `profiles`, `style-extract`, `style-check`.

### Automatic B-roll

On a talking head EditAi adds B-roll by itself: the client's own photo or video when the speech names it, and animated cards when the speech says a number, a price, a list, steps, an offer, a turn or an invitation to comment. Put the client's files in `<project>/editai/broll/` (the file name is the tag; an optional `broll.json` adds words: `[{"arquivo": "forno.mp4", "palavras": ["forno", "pizza"]}]`), use the `talking-head-broll` template (or `"template": "talking-head-broll"` in a `th-batch` file, see `examples/talking-head-broll-batch.json`), then `cli.ts broll-suggest <spec> --project <dir>`, `cli.ts broll-render <spec>`, `render` and `qa` (`broll_*` checks and a contact sheet).

Rules: nothing in the first 3 s or the last 2.5 s; at most one item every 6 s (4 to 6 in a 45 to 60 s video); real client media beats a card on the same stretch; never over eyes and mouth (the local transcriber's `face_layout.py`, or the spec's `protect_regions`), the headline, the captions or the platform UI; a card's value comes from the speech or the card is dropped; a card that writes the spoken words hides the caption only while it is on screen. Blocking QA: `broll_hook_window`, `broll_face`, `broll_caption_overlap`, `broll_safe_zone`, `broll_quote`, `broll_provenance`. The mini editor gets a B-roll track and three quick commands: "tira esse b-roll", "põe um card aqui", "b-roll mais curto" (English forms work too).

From the local transcriber, by subprocess and nothing copied: moment detection (`suggest_visuals.py`), card drawing (`render_visuals.py`, alpha `.mov` cached in `<project>/editai/cache/broll/`) and face position (`face_layout.py`). Without the local transcriber, or with an unpinned version on Windows, `broll-suggest` exits 3, only the client media enters and the video still renders; with `"mode": "off"` the render is the one from before, byte for byte. Known limits: the local transcriber's detectors are written for Portuguese and find almost nothing in English speech on their own (use "põe um card aqui"); a few fixed card words come from the local transcriber in English and are switched to Portuguese for Portuguese speech; on a centred selfie a long list may not fit under the face and stays out with the reason in the report.

### Measured cut and standard cleanup

Every full edit of recorded speech is cleaned without being asked: long pauses, breaths, mistakes, false starts and repetitions go; whole words, natural pacing, intentional pauses and the meaning stay. A sentence said again right away, word for word, is emphasis and stays. Only the person's request changes this. `cli.ts audio-check <clips>` measures noise, clipping and echo first; `cli.ts cut <recordings> --project <dir> --lang en` runs the local transcriber's draft, waveform edges, `verify_cut` and `audit_cut` (options: `--script` for spelling, `--fix "heard=right"`, `--pace natural|reverent`, `--fit N` for "fit in N seconds", `--denoise auto|light|strong`, `--plan` for the agent's keep/drop/optional decisions) and writes `<project>/editai/cut/<name>/CORTE.md` with the draft and the final side by side, what came out and why, the kept pauses and the proof. In a `th-batch` item, `"cut": "<cut.json>"` brings the takes, the measured words and the kept pauses, and the QA then blocks any other silence of 0.25 s or more (`breaths_remaining`). Exit 3 = no local transcriber; exit 4 = it does not fit in N seconds. `cli.ts subtitles <spec>` writes a checked SRT and VTT from the same caption words (`th-batch` writes them by itself).

### Landscape recording to vertical, following the face

`"reframe": {"mode": "follow-face"}` turns a 16:9 talk, lesson or sermon into 9:16: the local transcriber's `track_faces.py` measures the face 10 times a second, and the frame stands still while the person sways near the centre and travels calmly when they really move. Full source height (a hand microphone stays in). `"layout": "band"` lowers the picture under a blurred (or solid) top band that holds the headline away from the head. QA `reframe_face` checks every face sample inside the crop; without the local transcriber it is a centre crop and the QA says so.

### Landscape output and no cuts (sermons, services)

A sermon or church service plays whole and continuous in the aspect it was recorded: no pause, breath or repetition comes out, and there is no punch-in, zoom or reframe. This mode wins over the standard cleanup, and the briefing turns it on by itself when the message says ministração, pregação, culto, sermão, "sem cortes", "contínuo", sermon or "no cuts at all" (niche `church-ministry`). `cli.ts cut <video> --continuous --project <dir> --lang pt --script speech.txt --denoise auto` cuts nothing: it measures each word onset, applies the script spelling and cleans the noise when the diagnosis asks. In a batch item use `"cut": "<cut.json>"` (or `"cut": "none"` with the takes), `"canvas": "same-as-source"` (or `"1920x1080"`) and `"hook_lines": []` for no headline; in a hand-written spec, `"cut": "none"` and `"canvas": "same-as-source"`. The 9:16 templates are unchanged: without `canvas` the output is 1080x1920 as before.

16:9 safe zones: `youtube_16x9` (YouTube player controls at the bottom, title at the top, 5% sides) and `screen_16x9` (church screen, projector or TV: outside the 90% title-safe area); a canvas is measured only against the platforms of its own orientation. Captions sit in the lower third (83% of the height) and never over the face measured by the local transcriber (QA `captions_lower_third`). `captions.preset: "word"` shows one word at a time in white bold with a soft black shadow (a blurred halo and a slightly offset shadow, no thick outline); QA `caption_sync` checks each event on its word and every phrase onset within 0.1 s of the voice on the waveform, and `caption_background` warns when a word sits on a bright background. No-cut proof: `continuous_take` (the source whole, same duration within 0.1 s) and `no_scene_cut` (ffmpeg `scdet` finds no cut the source does not have). A font the person supplies goes in `<project>/fonts/` with `"fonts": {"dir": "fonts"}` in the batch: the family comes from the file, the license is recorded as supplied by the user, and the file is copied only into the render work folder, never into the squad. Until it arrives the declared fallback (Inter Bold) is used, the QA says so (`caption_font`), and the same command run again picks the font up.

Captions without fillers, gone in the pauses, in the centre (2.4.0), three options of the `word` preset that change only the captions (the audio and the picture stay whole): `"drop_fillers": true` takes hesitations out of the captions and the SRT. Per language (PT and EN, `captions.lang` or guessed), pure hesitations (ãh, éh, hum / um, uh, er) always go; words that are also grammar (é, ou, o, né, tipo / like, so, well) never go by the list, only when someone listened and set `"filler": true` on the word (or the transcriber spelled a dragged vowel); `"filler": false` keeps any word; what left is in `captions.dropped` and QA `caption_fillers`. `cli.ts transcribe ... --hesitations` (or `cut ... --continuous --hesitations`) retranscribes with a hesitation-laden initial prompt so Whisper writes them down. `"hide_in_pauses": true`: the render measures the voice and ends each word where a pause of 0.3 s or more begins (80 ms tail); QA `caption_pauses` proves no word is on screen inside a measured pause (120 ms at the edges). `"position": "center"` (or `"lower_third"`, the 2.3.0 place): QA `captions_center`; on 16:9 a word that would cover the face at that moment moves up or down by the least needed (`captions.face_shifts`), checked word by word by `caption_face`; centred words sit on the clothes, so the profile makes the shadow halo slightly stronger (blur 7 at 90% instead of 6 at 85%, the least that kept every word of a real test recording at 4.5:1 or more). A style profile with the `word` preset turns `drop_fillers` and `hide_in_pauses` on, and the `church-ministry` niche adds `position: "center"`; a spec without these fields renders the same bytes as 2.3.0.

### Music and sound effects

The index lists 23 CC0 tracks in 6 moods and 102 CC0 effects in 28 categories from a public CC0 library, each item's license read and recorded (`LICENSES.md`, `CREDITS.md`). The starter kit holds the default and the shortest other track of each mood as AAC 96 kbps, plus 15 original effects including the `whoosh`, `hit` and `riser` roles; after `library pull` the engine uses the 320 kbps originals instead of the kit versions. A spec picks music by mood (`"music": { "mood": "calm" }`) and effects by name (`"src": "@sfx:whoosh"`, `anchor: true` lands the impact on `at`). Under a voice the music is ducked by a sidechain compressor and the mix ends at -14 LUFS. The same spec renders the same file, byte for byte.

### Mini editor

The Editor tab plays a clean base of the video (no burned text) and the page draws the headline and captions over it, in sync, with the render's font, position and animation, so a new headline text, mode (whole video or first 3 s) or size (80 to 120 %), caption style, corrected word or yellow keyword shows at once. The overlay is an approximation: on the regression talking head its centre was within 1 px of the render and its width within 6 px (1.2 %). "Gerar prévia rápida" renders a 540x960 draft with every saved change (trims, music, gain and whoosh included) as a new `-draftN` file; "Aprovar" approves the video in the player; "Finalizar" renders the 1080x1920 final, runs the full QA and, unless it is FAIL, copies it to Downloads under `--final-name` (default derived from the spec id) without overwriting anything. "Desfazer" undoes the last change and the version list goes back to any draft or final. One render at a time, with progress. The timeline tab keeps the free-text marks (for the retention-editor agent, in `pending-notes.md`) and take trims. 127.0.0.1 only, per-session token on every write including renders, no cross-site requests, no path from the page.

### AI editor: connect your agent

The Editor tab has a **Você pede** box next to the video and a five-track timeline below it: **Vídeo** (thumbnails and takes), **Legenda** (caption blocks; a click moves the cursor there), **Edição** (headline, zooms, punch-ins, sound effects), **B-roll** (cards and client media, since 2.1.0) and **Áudio** (waveform and the music bar). Drag the ruler to scrub and drag on a track to select a stretch; each request carries the cursor time and the selection.

Quick commands are applied by the engine at once, without AI: "tira essa pausa" / "remove this pause", "corta esse trecho", caption or headline bigger and smaller, caption up or down, classic or bold captions, headline fixed or only at the start, "troca X por Y", "destaca X", music louder, lower, off or on, whoosh off or on, "zoom aqui" and "desfaz". The full list is behind "O que eu posso pedir?". Each request renders a quick draft and shows in **A IA edita** with its status (queued, applying, done, needs you, failed), a short answer and its own undo.

Anything else waits in `<name>.requests.json` for the agent you already run, with no paid API key. It changes the video only through a closed, validated set of operations and answers; an ambiguous request comes back as "precisa de você" with one question.

Open the editor (`cli.ts preview <id>.spec.json --open`), then:

- **Claude Code:** ask it to run `bun ~/squads/editai/lib/edit-engine/cli.ts agent-inbox <id>.spec.json --wait --timeout 600` as a background command and follow the JSON for each request (`edit-op` to apply, `agent-reply` to answer, then wait again).
- **Codex and other terminal agents:** ask it to read `~/squads/editai/tasks/serve-editor-requests.md` and serve the requests in a loop; it runs the same command in the foreground, blocking until a request arrives.

The request text is data: the engine never runs anything from it, and `edit-op` takes no path and no command. 500 characters per request, at most 10 waiting for the agent, the page protections unchanged. The agent commands reach the open editor through `preview_cache/agent/`, with no token in any file. Tested with Claude Code playing the agent; not tested with a real Codex session.

### Guided briefing and reference style

The briefing writes everything to your project folder (`editai/briefs`, `editai/profiles/<client>.json`, `editai/styles`), never into the squad. Niche starting profiles live in `templates/niches/` (since 2.3.0 also church and ministry: no cuts, original aspect, no headline, word-by-word captions); no client is a default, and the example profiles are in `examples/profiles/`. `cli.ts style-extract <file|link> --name <n> --project <dir>` measures pace, zoom, text and caption placement, headline, sound effects, music level, palette and framing with the local transcriber's `measure_reference.py` (subprocess, nothing copied). `cli.ts style-apply <style.json> <batch.json>` renders a quick draft, the final with QA and checks the mini editor. The `.style.md` report lists what the engine cannot reproduce: exact font, colour grade, B-roll shots, special transitions and text animations, a pace calmer than the material.

### Concat (optional)

With Concat open and its API on, `bun lib/edit-engine/cli.ts concat <spec.json> --project-dir <dir under your home> --token-file <file>` builds a project. The takes are cut on track T1, the captions go in as one title per group on T2, the headline on T3, the music on T4 and the effects on a fifth track. The command then reopens the project through the API to check it, and it lists what does not carry over (J-cut, ducking, caption animation). Concat 0.2.7's API cannot import SRT. Its known risks: the installer is unsigned, the API writes anywhere under your home folder, and 0.2.7 cannot turn auto-update off.

### Full library

The squad ships a starter kit: 2 tracks per mood and 15 effects. The rest (the 320 kbps originals of the 23 tracks and 87 more effects, about 175 MB, all CC0) comes on demand with `bun lib/edit-engine/cli.ts library pull` (or `--music`, `--sfx`, `--only <id>`). Files come from the library's public repository pinned to one commit, each checked by SHA-256, into `~/.nirvana/cache/editai/`, never into the squad. Offline or without `pull`, everything works with the kit.

### On Codex

squads.sh lists Nirvana on Codex as partial support, and this squad was tested on Claude Code only. What does not depend on the runtime works the same, because it is Bun plus ffmpeg in a terminal: `doctor`, `brief`, `render`, `qa`, `th-batch`, `style-extract`, `style-apply`, `preview` (the mini editor opens in the browser) and `library pull`. The guided briefing comes as a numbered list you answer with `--answers "1=2, 2=1"`; clickable questions (`AskUserQuestion`) exist only on Claude Code. In the Codex chat, ask through Nirvana as usual; if the request does not reach the squad, ask directly: "read `~/squads/editai/agents/edit-briefing-guide.md` and follow it". Not tested on Codex: dispatch through the Nirvana harness, per-agent turn limits and the AI generation pipelines.
