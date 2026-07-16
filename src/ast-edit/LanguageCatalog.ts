import * as path from 'node:path';

export interface LanguageDefinition {
  id: string;
  parser: string;
  extensions: readonly string[];
  filenames?: readonly string[];
  filenamePatterns?: readonly RegExp[];
}

function language(
  id: string,
  parser: string,
  extensions: string[],
  filenames?: string[],
  filenamePatterns?: RegExp[],
): LanguageDefinition {
  return { id, parser, extensions, filenames, filenamePatterns };
}

export const AUXILIARY_PARSERS = [
  'comment', 'markdown_inline', 'ocaml_type', 'php_only', 'vimdoc',
] as const;

export const LANGUAGE_DEFINITIONS: readonly LanguageDefinition[] = [
  language('ada', 'ada', ['.adb', '.ads']),
  language('angular', 'angular', ['.component.html']),
  language('arduino', 'arduino', ['.ino']),
  language('asm', 'asm', ['.asm', '.s']),
  language('astro', 'astro', ['.astro']),
  language('awk', 'awk', ['.awk']),
  language('bash', 'bash', ['.sh', '.bash', '.zsh']),
  language('bibtex', 'bibtex', ['.bib']),
  language('c', 'c', ['.c', '.h']),
  language('csharp', 'c_sharp', ['.cs']),
  language('cairo', 'cairo', ['.cairo']),
  language('clojure', 'clojure', ['.clj', '.cljs', '.cljc', '.edn']),
  language('cmake', 'cmake', ['.cmake'], ['CMakeLists.txt']),
  language('commonlisp', 'commonlisp', ['.lisp', '.lsp', '.cl', '.asd']),
  language('cpp', 'cpp', ['.cc', '.cpp', '.cxx', '.hh', '.hpp', '.hxx']),
  language('css', 'css', ['.css']),
  language('csv', 'csv', ['.csv']),
  language('cuda', 'cuda', ['.cu', '.cuh']),
  language('d', 'd', ['.d']),
  language('dart', 'dart', ['.dart']),
  language('diff', 'diff', ['.diff', '.patch']),
  language('desktop', 'desktop', ['.desktop']),
  language('devicetree', 'devicetree', ['.dts', '.dtsi']),
  language('dockerfile', 'dockerfile', ['.dockerfile'], ['Dockerfile', 'Containerfile'],
    [/^(dockerfile|containerfile)\..+$/]),
  language('dtd', 'dtd', ['.dtd']),
  language('editorconfig', 'editorconfig', ['.editorconfig']),
  language('emacs-lisp', 'elisp', ['.el']),
  language('elixir', 'elixir', ['.ex', '.exs']),
  language('elm', 'elm', ['.elm']),
  language('embedded-template', 'embedded_template', ['.erb', '.ejs', '.etlua']),
  language('erlang', 'erlang', ['.erl', '.hrl']),
  language('fish', 'fish', ['.fish']),
  language('fortran', 'fortran', ['.f', '.f90', '.f95', '.f03', '.f08']),
  language('gdscript', 'gdscript', ['.gd']),
  language('gdshader', 'gdshader', ['.gdshader']),
  language('git-config', 'git_config', ['.gitconfig', '.gitmodules']),
  language('git-rebase', 'git_rebase', [], ['git-rebase-todo']),
  language('gitattributes', 'gitattributes', ['.gitattributes']),
  language('gitignore', 'gitignore', ['.gitignore', '.ignore']),
  language('gleam', 'gleam', ['.gleam']),
  language('glsl', 'glsl', ['.glsl', '.vert', '.frag', '.geom']),
  language('go', 'go', ['.go']),
  language('godot-resource', 'godot_resource', ['.tres', '.tscn']),
  language('graphql', 'graphql', ['.graphql', '.gql']),
  language('groovy', 'groovy', ['.groovy', '.gradle']),
  language('haskell', 'haskell', ['.hs', '.lhs']),
  language('hcl', 'hcl', ['.hcl', '.tfvars']),
  language('html', 'html', ['.html', '.htm']),
  language('ini', 'ini', ['.ini', '.cfg']),
  language('java', 'java', ['.java']),
  language('javascript', 'javascript', ['.js', '.jsx', '.mjs', '.cjs']),
  language('jq', 'jq', ['.jq']),
  language('json', 'json', ['.json']),
  language('julia', 'julia', ['.jl']),
  language('just', 'just', ['.just'], ['Justfile']),
  language('kdl', 'kdl', ['.kdl']),
  language('kotlin', 'kotlin', ['.kt', '.kts']),
  language('latex', 'latex', ['.tex', '.sty']),
  language('liquid', 'liquid', ['.liquid']),
  language('lua', 'lua', ['.lua']),
  language('make', 'make', ['.mk'], ['Makefile', 'GNUmakefile']),
  language('markdown', 'markdown', ['.md', '.markdown']),
  language('matlab', 'matlab', ['.matlab']),
  language('nginx', 'nginx', ['.nginx']),
  language('nim', 'nim', ['.nim', '.nims']),
  language('nix', 'nix', ['.nix']),
  language('objc', 'objc', ['.m', '.mm']),
  language('ocaml', 'ocaml', ['.ml']),
  language('ocaml-interface', 'ocaml_interface', ['.mli']),
  language('perl', 'perl', ['.pl', '.pm', '.t']),
  language('php', 'php', ['.php', '.phtml']),
  language('powershell', 'powershell', ['.ps1', '.psm1', '.psd1']),
  language('prisma', 'prisma', ['.prisma']),
  language('protobuf', 'proto', ['.proto']),
  language('psv', 'psv', ['.psv']),
  language('python', 'python', ['.py', '.pyi', '.pyw']),
  language('qml', 'qmljs', ['.qml']),
  language('r', 'r', ['.r']),
  language('racket', 'racket', ['.rkt']),
  language('regex', 'regex', ['.regex']),
  language('requirements', 'requirements', [], ['requirements.txt'],
    [/^requirements(?:[-.][^.]+)*\.txt$/]),
  language('razor', 'razor', ['.cshtml', '.razor']),
  language('ruby', 'ruby', ['.rb', '.rake', '.gemspec'], ['Rakefile', 'Gemfile']),
  language('rust', 'rust', ['.rs']),
  language('scala', 'scala', ['.scala', '.sc']),
  language('scheme', 'scheme', ['.scm', '.ss', '.sld']),
  language('scss', 'scss', ['.scss']),
  language('solidity', 'solidity', ['.sol']),
  language('sln', 'sln', ['.sln']),
  language('sql', 'sql', ['.sql']),
  language('ssh-config', 'ssh_config', [], ['ssh_config', 'sshd_config']),
  language('svelte', 'svelte', ['.svelte']),
  language('swift', 'swift', ['.swift']),
  language('terraform', 'terraform', ['.tf']),
  language('templ', 'templ', ['.templ']),
  language('toml', 'toml', ['.toml']),
  language('tsx', 'tsx', ['.tsx']),
  language('tsv', 'tsv', ['.tsv']),
  language('tree-sitter-query', 'query', ['.query.scm']),
  language('typescript', 'typescript', ['.ts', '.mts', '.cts']),
  language('typst', 'typst', ['.typ']),
  language('verilog', 'systemverilog', ['.v', '.vh', '.sv', '.svh']),
  language('vim', 'vim', ['.vim']),
  language('vue', 'vue', ['.vue']),
  language('xml', 'xml', ['.xml', '.xsd', '.xsl', '.xslt', '.svg']),
  language('yaml', 'yaml', ['.yaml', '.yml']),
  language('zig', 'zig', ['.zig']),
];

const BY_EXTENSION = buildExtensionMap();
const BY_FILENAME = buildFilenameMap();
const EXTENSIONS_BY_LENGTH = [...BY_EXTENSION.entries()]
  .sort(([left], [right]) => right.length - left.length);

function buildExtensionMap(): Map<string, LanguageDefinition> {
  const result = new Map<string, LanguageDefinition>();
  for (const definition of LANGUAGE_DEFINITIONS) {
    for (const extension of definition.extensions) result.set(extension, definition);
  }
  return result;
}

function buildFilenameMap(): Map<string, LanguageDefinition> {
  const result = new Map<string, LanguageDefinition>();
  for (const definition of LANGUAGE_DEFINITIONS) {
    for (const filename of definition.filenames ?? []) result.set(filename.toLowerCase(), definition);
  }
  return result;
}

export function detectLanguage(filePath: string): LanguageDefinition | undefined {
  const filename = path.basename(filePath).toLowerCase();
  return BY_FILENAME.get(filename) ?? matchFilenamePattern(filename) ?? matchExtension(filename);
}

function matchFilenamePattern(filename: string): LanguageDefinition | undefined {
  return LANGUAGE_DEFINITIONS.find((definition) =>
    definition.filenamePatterns?.some((pattern) => pattern.test(filename)));
}

function matchExtension(filename: string): LanguageDefinition | undefined {
  for (const [extension, definition] of EXTENSIONS_BY_LENGTH) {
    if (filename.endsWith(extension)) return definition;
  }
  return undefined;
}

export function getParserAssetPath(definition: LanguageDefinition): string {
  const asset = `tree-sitter-wasm/${definition.parser}/tree-sitter-${definition.parser}.wasm`;
  return require.resolve(asset);
}

export function getRuntimeAssetPath(): string {
  return require.resolve('web-tree-sitter/web-tree-sitter.wasm');
}
