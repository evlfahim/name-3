import * as vscode from 'vscode';

export function activate(context: vscode.ExtensionContext) {
  context.subscriptions.push(
    vscode.commands.registerCommand('snippetshelf.insert', () => {
      vscode.window.showInformationMessage('SnippetShelf: insert command (scaffold)');
    })
  );
}

export function deactivate() {}
