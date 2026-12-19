## The format

```
<type>(<scope>): <summary>

[optional body: what changed and why]

[optional footer: BREAKING CHANGE: ..., Refs #12]
```

Example: `fix(file): log client address before the socket closes`

## Types: what kind of change

| Type       | Use it for                                                     |
| ---------- | -------------------------------------------------------------- |
| `feat`     | New behaviour: a new example, helper or option                 |
| `fix`      | A bug fix                                                      |
| `refactor` | Restructured code with the same behaviour                      |
| `perf`     | A speed or memory improvement                                  |
| `test`     | Adding or changing tests only                                  |
| `docs`     | README, comments, JSDoc                                        |
| `build`    | Dependencies, `package.json`, `vp pack` config, Vite+ upgrades |
| `ci`       | `.github/workflows/`                                           |
| `chore`    | Other tooling: lint/format rules, hooks, editor settings       |
| `revert`   | Undoing an earlier commit                                      |

There's deliberately no `style` type. The formatter runs on every commit, so formatting-only commits shouldn't happen.

## Scopes: which part of the project

Scopes follow the project's structure, so they're easy to guess:

- **Library:** `framing`, `protocol`, `backpressure`, `chat`, `config`
- **Examples:** `echo`, `framed`, `file`, `async`. Use `examples` when a change touches several.
- **Tooling:** `deps`, `lint`, `fmt`, `hooks`, `vscode`
- **Leave the scope out** when a change is project-wide, e.g. `ci: add GitHub Actions workflow`.

## Rules for the summary

1. **Imperative mood:** "add", "fix", "remove", not "added" or "fixes". A good test: it should complete the sentence _"If applied, this commit will …"_.
2. **Lowercase start, no full stop at the end.**
3. **At most 72 characters** for the whole first line.
4. **Say what changed, not how you feel about it:** `fix(chat): drop clients that exceed the line limit`, not `fix: fixed bug`.
5. **One logical change per commit.** If the summary needs "and", it's probably two commits.
6. **The body explains _why_.** The diff already shows _what_, so wrap the body at 72 characters and use it for reasons, trade-offs and context.

## Breaking changes

Add `!` after the scope, and explain in a footer what users must change:

```
refactor(framing)!: return unknown from createFrameDecoder

Bytes from the network can contain anything, so callers must now
check message shape with a type guard instead of trusting a cast.

BREAKING CHANGE: createFrameDecoder no longer takes a type parameter.
Use the guards in src/lib/protocol.ts, e.g. isUppercaseRequest().
```

## Example

```
build: scaffold project with Vite+ library template
feat(framing): add line and length-prefixed frame decoders
feat(backpressure): add writeAll helper that waits for drain
feat(chat): add line-based chat server with graceful shutdown
feat(examples): add echo, framed, file and async examples
test(framing): cover split, glued and oversized frames
build(deps): add Vite core alias so Vitest resolves vite under npm
fix(file): log client address before the socket closes
docs: add README with scripts, ports and project layout
chore(lint): enable type-aware Oxlint rules and Oxfmt options
refactor(framing)!: return unknown from createFrameDecoder
feat(protocol): add type guards for framed example messages
test(chat): wait for socket events instead of polling
ci: add GitHub Actions workflow with setup-vp
chore(vscode): use Oxc as formatter and fixer
```

You can skim this and see what happened without opening a single diff. Running `git log --oneline | grep '^.\{8\} fix'` lists every bug fix.

## What this gets you

- **History you can search,** by type or by part of the project.
- **Changelogs and version numbers can be generated automatically:** `feat` means a minor version bump, `fix` a patch, and `!` a major one.
- **Reviewers know what to expect:** a `refactor` shouldn't change behaviour, and a `test` commit shouldn't touch `src/`.
