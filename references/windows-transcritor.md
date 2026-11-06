# Windows: o transcritor local / the local transcriber

O EditAi usa um transcritor local, instalado à parte, para quatro coisas: o tempo de cada palavra da legenda, o medidor de estilo, os cards do B-roll e o corte medido. O comando `bun lib/edit-engine/cli.ts setup` instala ou confere esse transcritor. Ele nunca muda configuração do sistema e nunca instala programa de sistema: quando falta algo, diz como resolver e para.

## Português

### O que o setup confere no Windows

1. **Modo de Desenvolvedor ligado.** O instalador do transcritor cria links simbólicos na sua pasta de usuário, e o Windows só deixa criar esses links com o modo ligado (ou num terminal de administrador). Para ligar: Configurações > Privacidade e segurança > Para desenvolvedores > Modo de Desenvolvedor. Feche e abra o terminal depois. O setup só confere e explica; quem liga é você.
2. **Python, uv e git no PATH.** O setup usa o Python para rodar o instalador, o uv para montar o ambiente Python do transcritor e o git para baixar a versão fixada. No Windows, use `python` e não `python3`: esse nome costuma ser o atalho da Microsoft Store. Como instalar o que faltar:
   - Python: o instalador do python.org, com "Add python.exe to PATH" marcado;
   - uv: `winget install astral-sh.uv`;
   - git: `winget install Git.Git`;
   - ffmpeg: `winget install Gyan.FFmpeg`.

   Depois de instalar, abra outro terminal e rode o setup de novo.
3. **`PYTHONUTF8=1`.** Sem essa variável, o Python do Windows lê e grava arquivos na página de código do sistema e quebra os acentos do PT-BR. As chamadas do EditAi já ligam a variável sozinhas. Para comandos Python que você rodar à mão, rode `setx PYTHONUTF8 1` uma vez e abra outro terminal.
4. **Versão 1.0.0, fixa.** A versão seguinte do transcritor quebra a transcrição no Windows, porque a chave do cache dela usa `st_ctime_ns`. Por isso o EditAi fica na 1.0.0 e, no Windows, trata outra versão como ausente: sem cards, só a mídia do cliente, e o `doctor` avisa. Para testar outra versão por sua conta, defina `EDITAI_EDITONNY_ANY_VERSION=1` (nome interno da variável).
5. **Modelo de fala.** Na primeira vez, o setup baixa o modelo de fala (cerca de 1,6 GB). Depois disso, a transcrição roda sem internet.

### Se outra versão foi instalada por cima

Rode o setup. Ele instala a 1.0.0 fixada e o instalador guarda a versão anterior inteira numa pasta de backup ao lado, sem apagar nada. Depois, `bun lib/edit-engine/cli.ts doctor` mostra "transcritor local 1.0.0".

---

## English

EditAi uses a local transcriber, installed apart, for four things: caption word timings, the style meter, the B-roll cards and the measured cut. `bun lib/edit-engine/cli.ts setup` installs or checks it. It never changes system settings and never installs system programs: when something is missing it says how to fix it and stops.

What setup checks on Windows:

1. **Developer Mode on.** The transcriber's installer creates symbolic links in your user folder, and Windows allows them only with Developer Mode on (or in an admin terminal): Settings > Privacy & security > For developers > Developer Mode. Reopen the terminal afterwards. Setup only checks and explains; you switch it on.
2. **Python, uv and git on PATH.** Setup uses Python to run the installer, uv to build the transcriber's Python environment and git to fetch the pinned version. On Windows use `python`, not `python3` (usually the Microsoft Store shortcut). Install what is missing: Python from python.org with "Add python.exe to PATH", `winget install astral-sh.uv`, `winget install Git.Git`, `winget install Gyan.FFmpeg`. Then open a new terminal and run setup again.
3. **`PYTHONUTF8=1`.** Without it, Windows Python uses the system code page and breaks Portuguese accents. EditAi's own calls set it; for Python commands you run by hand, run `setx PYTHONUTF8 1` once and open a new terminal.
4. **Pinned to 1.0.0.** The next version of the transcriber breaks transcription on Windows (its cache key uses `st_ctime_ns`), so EditAi stays on 1.0.0 and treats another version on Windows as missing; `doctor` says so. `EDITAI_EDITONNY_ANY_VERSION=1` (internal variable name) lets you try another version at your own risk.
5. **Speech model.** The first run downloads the speech model (about 1.6 GB); after that, transcription works offline.

If another version was installed over it, run setup: it installs the pinned 1.0.0, and the installer keeps the previous version whole in a backup folder next to it. `doctor` then shows "transcritor local 1.0.0".
