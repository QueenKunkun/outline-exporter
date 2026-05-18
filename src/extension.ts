import * as vscode from 'vscode';

const SYMBOL_ICONS: Record<number, string> = {
  [vscode.SymbolKind.File]: '📄',
  [vscode.SymbolKind.Module]: '📦',
  [vscode.SymbolKind.Namespace]: '🔷',
  [vscode.SymbolKind.Package]: '📦',
  [vscode.SymbolKind.Class]: '🟠',
  [vscode.SymbolKind.Method]: '🔹',
  [vscode.SymbolKind.Property]: '🔸',
  [vscode.SymbolKind.Field]: '🔸',
  [vscode.SymbolKind.Constructor]: '🔨',
  [vscode.SymbolKind.Enum]: '🔢',
  [vscode.SymbolKind.Interface]: '🔷',
  [vscode.SymbolKind.Function]: '🟣',
  [vscode.SymbolKind.Variable]: '🔡',
  [vscode.SymbolKind.Constant]: '🔒',
  [vscode.SymbolKind.String]: '🔤',
  [vscode.SymbolKind.Number]: '🔢',
  [vscode.SymbolKind.Boolean]: '☑️',
  [vscode.SymbolKind.Array]: '📋',
  [vscode.SymbolKind.Object]: '🔶',
  [vscode.SymbolKind.Key]: '🔑',
  [vscode.SymbolKind.Null]: '∅',
  [vscode.SymbolKind.EnumMember]: '🔹',
  [vscode.SymbolKind.Struct]: '🏗️',
  [vscode.SymbolKind.Event]: '⚡',
  [vscode.SymbolKind.Operator]: '➕',
  [vscode.SymbolKind.TypeParameter]: '🔠',
};

const SYMBOL_LABELS: Record<number, string> = {
  [vscode.SymbolKind.File]: 'file',
  [vscode.SymbolKind.Module]: 'module',
  [vscode.SymbolKind.Namespace]: 'namespace',
  [vscode.SymbolKind.Package]: 'package',
  [vscode.SymbolKind.Class]: 'class',
  [vscode.SymbolKind.Method]: 'method',
  [vscode.SymbolKind.Property]: 'property',
  [vscode.SymbolKind.Field]: 'field',
  [vscode.SymbolKind.Constructor]: 'constructor',
  [vscode.SymbolKind.Enum]: 'enum',
  [vscode.SymbolKind.Interface]: 'interface',
  [vscode.SymbolKind.Function]: 'function',
  [vscode.SymbolKind.Variable]: 'variable',
  [vscode.SymbolKind.Constant]: 'constant',
  [vscode.SymbolKind.String]: 'string',
  [vscode.SymbolKind.Number]: 'number',
  [vscode.SymbolKind.Boolean]: 'boolean',
  [vscode.SymbolKind.Array]: 'array',
  [vscode.SymbolKind.Object]: 'object',
  [vscode.SymbolKind.Key]: 'key',
  [vscode.SymbolKind.Null]: 'null',
  [vscode.SymbolKind.EnumMember]: 'enum member',
  [vscode.SymbolKind.Struct]: 'struct',
  [vscode.SymbolKind.Event]: 'event',
  [vscode.SymbolKind.Operator]: 'operator',
  [vscode.SymbolKind.TypeParameter]: 'type parameter',
};

function getConfig() {
  const cfg = vscode.workspace.getConfiguration('outlineExporter');
  return {
    showLineNumber: cfg.get<boolean>('showLineNumber', true),
  };
}

function symbolsToPlainText(
  symbols: vscode.DocumentSymbol[],
  showLineNumber: boolean,
  showLabel: boolean,
  indent = 0
): string {
  return symbols.map(symbol => {
    const icon = SYMBOL_ICONS[symbol.kind] ?? '•';
    const label = SYMBOL_LABELS[symbol.kind] ?? 'symbol';
    const parts: string[] = [];
    if (showLabel) { parts.push(label); }
    if (showLineNumber) { parts.push(`line ${symbol.range.start.line + 1}`); }
    const meta = parts.length ? `  [${parts.join(', ')}]` : '';
    const line = `${'  '.repeat(indent)}${icon} ${symbol.name}${meta}`;
    const children = symbol.children.length
      ? '\n' + symbolsToPlainText(symbol.children, showLineNumber, showLabel, indent + 1)
      : '';
    return line + children;
  }).join('\n');
}

function symbolsToMarkdown(
  symbols: vscode.DocumentSymbol[],
  showLineNumber: boolean,
  showLabel: boolean,
  indent = 0
): string {
  return symbols.map(symbol => {
    const icon = SYMBOL_ICONS[symbol.kind] ?? '•';
    const label = SYMBOL_LABELS[symbol.kind] ?? 'symbol';
    const labelPart = showLabel ? ` \`${label}\`` : '';
    const linePart = showLineNumber ? ` *(line ${symbol.range.start.line + 1})*` : '';
    const bullet = `${'  '.repeat(indent)}- ${icon} **${symbol.name}**${labelPart}${linePart}`;
    const children = symbol.children.length
      ? '\n' + symbolsToMarkdown(symbol.children, showLineNumber, showLabel, indent + 1)
      : '';
    return bullet + children;
  }).join('\n');
}

async function getSymbols(uri: vscode.Uri): Promise<vscode.DocumentSymbol[] | undefined> {
  return vscode.commands.executeCommand<vscode.DocumentSymbol[]>(
    'vscode.executeDocumentSymbolProvider',
    uri
  );
}

async function exportOutline(asMarkdown: boolean) {
  const editor = vscode.window.activeTextEditor;
  if (!editor) {
    vscode.window.showErrorMessage('No active editor.');
    return;
  }

  const uri = editor.document.uri;
  const fileName = vscode.workspace.asRelativePath(uri);
  const symbols = await getSymbols(uri);

  if (!symbols || symbols.length === 0) {
    vscode.window.showWarningMessage('No outline symbols found for this document.');
    return;
  }

  const { showLineNumber } = getConfig();
  // For markdown source files, all symbols are headings/strings — label adds no value
  const showLabel = editor.document.languageId !== 'markdown';

  let content: string;
  let languageId: string;

  if (asMarkdown) {
    content = [
      `# Outline: ${fileName}`,
      '',
      symbolsToMarkdown(symbols, showLineNumber, showLabel),
    ].join('\n');
    languageId = 'markdown';
  } else {
    content = [
      `Outline: ${fileName}`,
      '='.repeat(`Outline: ${fileName}`.length),
      '',
      symbolsToPlainText(symbols, showLineNumber, showLabel),
    ].join('\n');
    languageId = 'plaintext';
  }

  const doc = await vscode.workspace.openTextDocument({ content, language: languageId });
  await vscode.window.showTextDocument(doc, { preview: false, viewColumn: vscode.ViewColumn.Beside });
}

export function activate(context: vscode.ExtensionContext) {
  context.subscriptions.push(
    vscode.commands.registerCommand('outlineExporter.exportOutline', () => exportOutline(false)),
    vscode.commands.registerCommand('outlineExporter.exportOutlineMarkdown', () => exportOutline(true)),
  );
}

export function deactivate() {}
