import { Plugin } from 'obsidian';

export default class SnippetShelfPlugin extends Plugin {
  async onload() {
    this.addCommand({
      id: 'insert-snippet',
      name: 'Insert snippet',
      callback: () => {
        // scaffold
      }
    });
  }

  onunload() {}
}
