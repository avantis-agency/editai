# EditAi

O vídeo curto que segura a atenção, editado no seu computador. Grátis.

O squad está na pasta [`editai/`](editai/). A página completa, com o que ele faz e como instalar, está em [`editai/README.md`](editai/README.md) e no marketplace: [squads.sh/avantis-agency/editai/editai](https://squads.sh/pt/avantis-agency/editai/editai).

## Instalar

```bash
cd ~
npx squads add avantis-agency/editai/editai -y
cd ~/squads/editai
bun lib/edit-engine/cli.ts setup
nrv validate squad editai --fix
nrv activate editai
```

O pacote completo (todos os arquivos, com fontes e áudios) também está em cada [release](https://github.com/avantis-agency/editai/releases/latest): descompacte a pasta `editai` dentro de `~/squads/` e rode o `setup`.

---

**English:** EditAi is a free Nirvana-OS squad that edits retention-paced short videos on your computer. The squad lives in [`editai/`](editai/); install it with the commands above. Full description in [`editai/README.md`](editai/README.md#english).
