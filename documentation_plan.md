# Plano Mestre de Documentação — `archdots` (`dots`)

Este documento é a referência técnica completa de **todos os conceitos, comportamentos internos, comandos CLI, formatos de configuração, gerenciadores de pacotes, armadilhas e arquitetura** do `archdots`, estruturado na taxonomia recomendada para o **Astro Starlight**:

> **Estrutura sugerida no Starlight:** `Conceitos` → `Guias (Tarefas)` → `Referência (CLI & Formatos)` → `Internals & Contribuição` → `Limitações & Armadilhas`

---

## Parte 1 — Conceitos Fundamentais

### 1.1. Visão Geral e Arquitetura de Diretórios
- **`~/.local/share/chezmoi`** (`CHEZMOI_FOLDER`): Repositório Git do `chezmoi`.
  - Estrutura do `chezmoi_template/`:
    - `.chezmoiroot` aponta para `home/` (assim `archdots/` fica fora de `home/` e não é copiado como arquivo solto no `$HOME`).
    - `home/dot_config/symlink_archdots.tmpl` usa template `chezmoi` (`{{ .chezmoi.sourceDir }}/../archdots`) para criar o symlink `~/.config/archdots` funcionando em qualquer `$HOME`.
    - `home/.chezmoiignore` ignora `.venv`, `.git`, `__pycache__` e `.config/archdots/external` (pois o próprio `dots` gerencia repositórios externos).
    - `archdots/config.yaml` contém o template inicial comentado de configuração.
    - `.gitignore` na raiz do repositório.
- **`~/.config/archdots`** (`CONFIG_FOLDER`):
  - `config.yaml` (e arquivos importados via `import:`)
  - `packages/` (opcionalmente organizado por `<platform>/`, criado automaticamente pelo `new` apenas se já existir alguma pasta de plataforma)
  - `health/` (idem)
  - `commands/` (comandos customizados do usuário)
  - `external/` (repositórios externos Git clonados)
  - `external-lock.yaml` (lockfile de commits dos repositórios externos Git)
- **`~/.cache/archdots`** (`CACHE_FOLDER`, ou `~/AppData/Local/Temp/archdots` no Windows):
  - `command_tree.json` e `metadata_dict.json` (cache da CLI)
  - `config.yaml.cache` (cache do `config.yaml` mesclado)
  - `<pkg>/` e `health/<pkg>/` (working directories de execução dos `PKGBUILD`s, com scripts gerados `<fn>.sh`/`.ps1` e `sources.txt` inspecionáveis para debug).
- **`MODULE_PATH` (Instalação em produção vs. editável):**
  - Modo editável (`-e` ou rodando do repo): `MODULE_PATH` é a raiz do repositório.
  - Modo instalado (`uv tool install` / `pip install .`): copia `commands/`, `chezmoi_template/` e `default_packages/` para `~/.local/share/archdots`, controlando atualização via arquivo `.stamp` (`<versão>:<mtime de __init__.py>`).

### 1.2. Hierarquia e Detecção de Plataformas (`Platform`)
- **Herança (`Platform.base` e `supports()`):**
  - `ubuntu → debian → linux`
  - `archlinux → linux`, `fedora → linux`
  - `hyprland` e `bspwm` têm `base = ["ubuntu", "archlinux"]` (atenção: `Platform.supports()` avalia recursivamente apenas a partir do primeiro `base` que resolve).
  - `windows` (raiz independente).
- **Ordem de detecção (mais específica primeiro):** `Hyprland` → `Bspwm` → `ArchLinux` → `Ubuntu` → `Debian` → `Fedora` → `Linux` → `Windows`.
- **Como cada plataforma é detectada:**
  - Distros Linux: leitura de `/etc/os-release` (`ID=`).
  - `hyprland`: variável de ambiente `HYPRLAND_INSTANCE_SIGNATURE` ou fallback `pgrep -x Hyprland`.
  - `bspwm`: `pgrep -x bspwm`.
  - **Consequência prática importante:** `hyprland` e `bspwm` são dinâmicas (dependem da sessão/WM em execução). Pacotes, *health scripts* e `import`s condicionais com `platform='hyprland'` aparecem/somem conforme o WM ativo.

### 1.3. Estados de Pacotes e Health Scripts
| Estado | Instalado/Configurado | Em `config.yaml` | Observação |
| --- | :---: | :---: | --- |
| `managed` | ✅ | ✅ | Estado ideal. |
| `pending` | ❌ | ✅ | Será instalado/configurado no `dots sync`. |
| `unmanaged` | ✅ | ❌ | Apenas pacotes (exceto `deb` e `dependencies`). Revisado via `dots pkg review`. |
| `dependencies` | ✅ | ❌ | Instalado via `depends`, `installed_dependencies` ou auto-instalado pelo gerenciador nativo. Se adicionado em `pkgs`, vira `managed`. |
| `registry` | ❌ | ❌ | `PKGBUILD`s em `packages/` ou `health/` (e externos) fora do `config.yaml`. |
| `ignored` | Qualquer | `ignored_pkgs` | Match exato, `glob:...` ou `re:...`. Em conflito com `pkgs`, `ignored_pkgs` vence (com *warning*). |

---

## Parte 2 — Guias (Fluxos de Uso) *(Ideais para embeds de Asciinema)*

### 2.1. Instalação e Setup Inicial (`Bootstrap` & `dots init`)
- **Zero-dependency bootstrap:**
  - Linux: `curl -fsSL https://raw.githubusercontent.com/AlanJs26/dots/main/install.sh | sh` (flags `--run-init`, `--repo-zip-url`). Redireciona `</dev/tty` quando disponível para manter prompts interativos mesmo via pipe. Instala `uv` automaticamente (usando `apt-get`/`dnf`/`pacman`/`zypper`/`apk` se faltar `curl`/`wget`/`tar`).
  - Windows: `irm https://raw.githubusercontent.com/AlanJs26/dots/main/install.ps1 | iex` (flags `-RunInit`, `-NonInteractive`, `-RepoZipUrl`). Instala `uv` e garante `git` via `winget`.
  - Desenvolvimento: `uv sync` + `uv run runner.py <cmd>` ou `pip install .`.
- **Fluxos do `dots init` (`--remote`, `--from-scratch`):**
  1. Instala `default_packages/` faltantes (`linux/chezmoi`; `windows/gsudo`, `scoop`, `choco`, `chezmoi`). Subpastas `_optional/` (como `gh`) são ignoradas nessa etapa.
  2. Se já existir `existing_remotes`, preserva o repositório sem sobrescrever (idempotente).
  3. **Do zero:** cria branch `main`, faz cópia não-destrutiva do `chezmoi_template/`, configura identidade Git fallback (`archdots` / `archdots@localhost`) se não houver `user.name`/`user.email`, faz commit `:tada: Init chezmoi` (fallback ASCII), configura remote opcional e aplica.
  4. **Clonar remoto existente:** faz backup de `~/.config/archdots` para `.bak` (se contiver arquivos além de `config.yaml`), oferece `--dry-run --verbose` e roda `chezmoi init --apply --force`.
  5. **SSH para repositórios privados (remotos de rede):** prompt oferecendo **GitHub CLI (`gh`)** (instala `default_packages/_optional/{linux,windows}/gh` e roda `gh auth login -p ssh`), **manual** (`ssh-keygen -t ed25519`, exibe chave pública em painel `rich`) ou **pular**.
  6. **Diagnóstico Pós-Setup:** checa `git`, `curl`, `chezmoi`, editor de terminal e exibe contagens de `pending_pkgs`, `pending_health` e `unmanaged_pkgs`.
- **Modos não-interativos:**
  - `ARCHDOTS_ASSUME_YES=1` (usado no `init`) + `ARCHDOTS_GIT_ORIGIN=<url>`.
  - `ARCHDOTS_NON_INTERACTIVE=1` (usado no `PromptSession`).
  - Detecção automática de `not sys.stdin.isatty()` (`auto_yes` retorna `True`; modo não-interativo usa `default`).

### 2.2. Sincronização Diária (`dots sync` e `dots status`)
- **Ordem de execução de `dots sync`:** `files` → `external` (se houver `external:` no `config.yaml`) → `pkgs` → `health`.
- Aceita filtro de tipo (`files`, `external`, `pkgs`, `health`), `--commit` (para `files`) e argumentos extras (`extra`). Agrega exit codes.
- **`dots sync files`:** roda `chezmoi re-add`, faz `chezmoi forget --force` em paralelo (`ThreadPoolExecutor(max_workers=4)`) nos itens da chave `chezmoi:` do `config.yaml`, re-adiciona com `chezmoi add --force`, roda `git add .` e abre prompt de commit/push com mensagem padrão `DD-MM-YY HH:MM:SS` (editável).
- **`dots sync pkgs`:** instala pendentes por gerenciador (continuando para os demais se um falhar e atualizando `PATH`), pergunta se deseja abrir `dots pkg review` quando há `unmanaged`, e avisa sobre pacotes `registry` não listados ou pacotes `obscured` por custom packages de mesmo nome.
- **`dots sync health`:** sincroniza apenas os *health scripts* listados em `config["health"]` (exceto quando nomes são passados explicitamente; suporta `--force` e `--unconfigure`).
- **`dots pkg review` (TUI interativa):**
  - Navegação e ações por tecla: `(a)dd`, `(u)ninstall`, `(i)gnore`, `(s)kip`, `(i)nstall`, `(r)emove`, `(d)elete`, `(q)uit`, `j`/`k`/backspace (e setas no Windows via `msvcrt`).
  - Janela deslizante de 10 linhas; linhas `registry` ficam ocultas.
  - Se sair com `q` após decisões parciais, pergunta `"Apply partial decisions?"`.
  - Aplica em ordem de menor para maior risco: 1) salva `config.yaml`, 2) instala pendentes, 3) desinstala/deleta.
- **`dots status`:** painel consolidado de `Packages` (`managed`, `unmanaged`, `pending`, `dependencies`, `registry`, `ignored`), `Files` (`managed` via `chezmoi managed`, `pending` combinando `chezmoi diff` filtrado + `git diff --cached`) e `Health` (`configured`, `pending`, `registry`).

---

## Parte 3 — Referência Técnica (CLI, Formatos e Gerenciadores)

### 3.1. Configuração (`config.yaml` & `dots settings`)
- **Chaves:** `import`, `chezmoi`, `pkgs` (chave legada `pkg` ainda tolerada em alguns comandos), `ignored_pkgs`, `health`, `external`.
- **Mecânica de `import` e `save()`:**
  - Caminhos relativos (`./...`) resolvem a partir de `CONFIG_FOLDER`; suporta imports recursivos e condicionais por plataforma (`- ./ubuntu.yaml: ubuntu`).
  - Merge sem duplicatas (`merge_unique`) sobre os defaults do template; cache em `config.yaml.cache` invalidado por mtime de qualquer arquivo importado.
  - **Salvamento distribuído:** `ConfigManager.save()` escreve alterações de volta no arquivo correto preservando comentários via `ruamel.yaml`.
  - **Auto-criação:** ler `config.yaml` cria o arquivo a partir do template se não existir (por isso o módulo `external` possui guarda zero-state antes de chamar `ConfigManager().load()`).
- **Subcomandos `dots settings`:**
  - `dump`: imprime YAML mesclado com syntax highlighting (`rich.syntax.Syntax`).
  - `edit`: abre `config.yaml` no editor (`$EDITOR` → `$VISUAL` → `nano`/`vim`/`vi`/`xdg-open` no Linux; navegador padrão no Windows).
  - `query <query> [--raw]`: notação de ponto com suporte a índices numéricos de lista (ex.: `.pkgs.custom.0`, `.` para raiz). `--raw` imprime texto puro apenas para escalares (e YAML colorido para `dict`/`list`).
  - *(Nota: `dump.py` e `edit.py` não possuem cabeçalho `ARCHDOTS`, usando help automático.)*

### 3.2. Gerenciamento de Dotfiles (`dots file`)
- `add <target_files...>`, `forget <files...>`, `git [-- <args...>]` (usar `--` antes de flags longas, ex.: `dots file git -- status --short`).
- `list [folder...] [-s managed|pending|unmanaged] [--tree] [--level N]`: decodifica prefixos do `chezmoi` (`dot_`, `private_`, `executable_`, `.tmpl`, `.literal`) e filtra falsos-positivos de `umask` (ex.: `0644` vs `0664` não conta como `pending`).
- `diff`: executa `chezmoi diff --reverse` (mudanças locais em relação ao repo), aplica filtro anti-umask (`filter_chezmoi_diff`) e, se vazio, faz **fallback** para `chezmoi git -- diff --cached`.

### 3.3. Gerenciadores de Pacotes (`PackageManager`)
Apenas gerenciadores disponíveis no sistema (`is_available()`) são registrados:
- **`pacman`:** usa `yay` (`aur_helper`). `-Q` vs `-Qe` separa explícitos de dependências; `Custom.uninstall()` consulta `pacman -Qii ... Required By` para não remover dependências ainda exigidas por pacotes `managed`.
- **`apt`:** lê `/var/lib/apt/extended_states` (fallback `apt-mark showauto`), constrói grafo de dependências com `Provides` e SCCs (algoritmo de Tarjan) para ciclos, exclui base OS (`Essential`, `Protected`, `Priority` `required`/`important`) e bibliotecas (`libs`, `oldlibs`, `introspection`), e ignora pacotes cobertos por `deb` ou `custom`. No `uninstall()`, simula remoções extras (`apt-get -s remove`) e, se houver dependentes reversos, emite *warning* e remove `-y` para confirmação manual.
- **`deb`:** formato `nome@https://.../arquivo.deb`. Baixa com `User-Agent`, define permissão `0644` no `/tmp/*.deb` (evitando warning do `_apt`), instala com `sudo apt-get install -y` e limpa em `finally`. Nunca aparece como `unmanaged`.
- **`uv`:** `uv tool`, suporta versão de Python `pkg@3.12` (gera aliases `pkg`, `pkg@3.12`, `pkg@3.12.x`), instala um pacote por vez e atualiza o `PATH`.
- **`npm`:** `npm -g`, exclui ferramentas bundled (`npm`, `corepack`, `node-gyp`, `nopt`, `semver`) de `unmanaged`.
- **`scoop`:** suporta `bucket/pkg` com adição automática de buckets.
- **`winget`:** resolve mapeamento Nome ↔ Id via PowerShell `Get-WinGetPackage`.
- **`custom` e `health`:** descritores `pm:pkg`, `pkg` (assume `custom:`), e **`custom:<repo>/<pkg>` / `<repo>/<pkg>`** para desambiguar pacotes customizados de repositórios externos.

### 3.4. Formato `PKGBUILD` (Parser Lark & Ciclo de Vida)
- **Campos:** obrigatórios (`description`, `url`, `depends`, `source`); opcionais (`platform`, `source_on_check`, `elevated`, `installed_dependencies`, `inverse_depends` e variantes `<plat>_depends`, `<plat>_installed_dependencies`, `<plat>_inverse_depends`).
- **Funções:** obrigatórias (`install`, `uninstall`, `check`); opcionais (`update`, `check_updates`); variantes Windows (`*_powershell`).
- **Helpers customizados:** variáveis (strings preservando aspas simples/duplas via `QuotedStr`, arrays, booleanos, números) e funções iniciadas com `_` são injetadas no script gerado. Identificadores desconhecidos sem `_` são ignorados com *warning* deduplicado.
- **Handlers de `source`:** GitHub repo URL (baixa zipball via API), `.git` (`git clone`), `.tar.gz`, `.zip`, download direto. Extração detecta raiz única, persiste caminhos em `sources.txt` e expõe `${sourced[N]}` (Bash) / `$sourced["N"]` (PowerShell), além de `$PKGPATH`. Erros HTTP/rede viram `PackageException`.
- **Execução:** `cwd` = pasta de cache do pacote; `elevated=true` aplica `sudo`/`gsudo` em `install`/`uninstall`/`update` (nunca em `check`); Windows usa Git Bash ou PowerShell (com helpers `Uninstall-Program` e `which` injetados); `refresh_session_path()` atualiza `PATH` antes e depois.
- **Semântica `install` / `update` / `check_updates`:**
  - `force=False` em pacote já instalado (ex.: dependência) → `"Already installed"` (não reexecuta).
  - `force=True` em pacote já instalado (ex.: `dots pkg install <pkg>`) → roda `update()` se definido, senão `install()`.
  - `dots pkg check_updates`: exit `0` se há updates, exit `1` caso contrário.
- **Criação e remoção (`new` / `delete`):** `dots pkg new` e `dots health new` normalizam o nome (`.casefold().replace(" ", "_")`) e validam ciclos de dependências antes de salvar; `dots pkg uninstall` pergunta se remove do `config.yaml`; `dots pkg delete` desinstala se ativo, apaga pasta e remove do `config.yaml`.

### 3.5. Repositórios Externos (`dots external`)
- **Manifesto obrigatório:** `external.yaml` com `name` (`^[a-zA-Z_-]+$`) e `description`.
- **Configuração (`external:` em `config.yaml`):** aceita string simples, dict aninhado (`{src: {revision, exclude, include}}`) ou dict plano (indentação no mesmo nível). Suporta URLs Git (normalizando `http(s)://(www.)?github.com/...`), shorthand `user/repo`, `git@github.com:...` e caminhos locais (`~/...`, `/...`, `./...`).
- **Lockfile e pastas:** `~/.config/archdots/external-lock.yaml` (somente Git). Resolução por lockfile com fallback para `git remote get-url origin`; detecção de colisão de `name`; pastas órfãs em `external/` são ignoradas; `remove` nunca apaga pastas locais externas; `add` de pasta local inexistente apenas avisa.
- **Filtros `exclude` → `include`:** aceitam singular/plural (`package`/`packages`, `health`/`healths`, `command`/`commands`), `"all"` e prefixos pontuados de comandos (`cmd`, `cmd.sub`, com reabilitação de subcomando via `include`). Precedência de nomes: local > externos na ordem declarada.
- **Comandos:** `list` (emite *warning* para pastas locais inexistentes), `add <source> [-r/--revision]`, `remove <target> [-y]`, `update [name...]` (compara config vs. lockfile; ignora locais), `info [name]`.

### 3.6. Comandos Customizados Dinâmicos & CLI Global
- **Descoberta:** `MODULE_PATH/commands` > `CONFIG_FOLDER/commands` > `<external>/commands`. Pastas viram subcomandos; `foo/foo.py` define metadata do grupo; nomes com `_` ficam ocultos do `--help`; pastas sem `.py` são omitidas.
- **Execução:**
  - `.py`: `args` injetado como dict global.
  - `.sh` / executáveis: `declare -A args=(...)` (booleanos `0`/`1`, listas separadas por espaço) + variável `$ARCHDOTS` apontando para `runner.py`.
- **Bloco `ARCHDOTS`:** `help`, `arguments` (`name`, `help`, `required`, `type: str|bool|int`, `choices`, `nargs`), `flags` (`long`, `short`, `help`, `required`, `type`, `nargs`, `choices`; argumento opcional com `nargs != "*"` vira `?`).
- **Flags globais e UI:** `dots --info`, `dots --clear-argument-cache` (limpa `command_tree.json`, `metadata_dict.json` e `config.yaml.cache`), paginação automática `print_paged` (desativada no Windows ou fora de TTY), barras de progresso transitórias, `Ctrl+C` silencioso e `os._exit(1)` em exceções customizadas.

---

## Parte 4 — Internals e Contribuição

- **Extensão de `PackageManager`:** classe abstrata com `SingletonMeta`, `@memoize` (`use_memo: bool`), `bulk_get_installed` paralelo via `ThreadPool`.
- **Exceções customizadas:** `PackageException`, `PackageManagerException`, `SettingsException`, `CommandException`, `ParseException`, `GuiException` (capturadas e formatadas em vermelho no `stderr` em `main()`).
- **Testes:**
  - Unitários: `uv run python -m unittest discover -s tests/unit -v` (`test_phase1.py` a `test_phase5.py`).
  - Integração Docker: `tests/docker/run_tests.sh [ubuntu|archlinux|all]` (3 fases: bootstrap, workflows, restore com `PtySession` e fixtures HTTP/Git/`.deb`/npm).
- **Assets existentes:** `.vhs/file.gif` e `.vhs/review.gif` (podem ser reutilizados ou substituídos por gravações `asciinema`).

---

## Parte 5 — Armadilhas, Inconsistências e Limitações Conhecidas

1. **Limitações do Parser Lark:** chaves `{}` desbalanceadas dentro de strings/heredocs no corpo das funções `PKGBUILD` podem confundir o parser.
2. **Nomenclatura de pacotes:** `:` é proibido no nome do pacote; `dots pkg new` e `dots health new` normalizam nomes com `.casefold().replace(" ", "_")`; o nome da pasta **é** o nome do pacote; `get_packages` para no primeiro `PKGBUILD` encontrado (ignorando `PKGBUILD`s aninhados).
3. **Inconsistências atuais no código (validar/corrigir antes de documentar como comportamento final):**
   - `dots pkg delete` remove o pacote de `config.yaml`, mas `dots health delete` **não** remove o nome da lista `health:` no `config.yaml`.
   - `commands/init.py` menciona `"default_packages: false"` no aviso, mas essa chave não é lida no código atual.
   - `README.md` ainda cita `dots file sync` e `dots pkg sync` (os comandos públicos reais são `dots sync files` e `dots sync pkgs`).
   - `dots init` sem `chezmoi` no `PATH` apenas emite *warning* em vez de falhar.
