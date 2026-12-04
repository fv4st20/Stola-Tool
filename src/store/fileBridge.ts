import type { StolarzProject } from '../types/domain';

interface ElectronTextBridge {
  saveTextFile?: (opts: {
    title?: string;
    defaultPath?: string;
    filters?: Array<{ name: string; extensions: string[] }>;
    content: string;
  }) => Promise<{ canceled?: boolean; saved?: boolean; filePath?: string }>;
  openTextFile?: (opts: {
    title?: string;
    filters?: Array<{ name: string; extensions: string[] }>;
  }) => Promise<{ canceled?: boolean; fileName?: string; content?: string; text?: string }>;
}

function getElectronBridge(): ElectronTextBridge | undefined {
  return (window as unknown as { electronAPI?: ElectronTextBridge }).electronAPI;
}

function sanitizeFileSlug(name: string): string {
  return (
    name
      .trim()
      .replace(/[\\/:*?"<>|]+/g, '_')
      .replace(/\s+/g, '_')
      .slice(0, 64) || 'Projekt_StolarzCAD'
  );
}

export async function saveProjectToJsonFile(
  project: StolarzProject
): Promise<{ saved: boolean; label?: string }> {
  const content = JSON.stringify(project, null, 2);
  const defaultFileName = `${sanitizeFileSlug(project.name)}.stolarz.json`;
  const bridge = getElectronBridge();

  if (bridge?.saveTextFile) {
    const res = await bridge.saveTextFile({
      title: 'Zapisz projekt StolarzCAD (.json)',
      defaultPath: defaultFileName,
      filters: [{ name: 'Projekt StolarzCAD (.json)', extensions: ['json'] }],
      content,
    });
    if (res.canceled) return { saved: false };
    return { saved: true, label: res.filePath || defaultFileName };
  }

  // Browser fallback
  const blob = new Blob([content], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = defaultFileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
  return { saved: true, label: defaultFileName };
}

export async function openProjectFromJsonFile(): Promise<{
  project?: StolarzProject;
  error?: string;
}> {
  const bridge = getElectronBridge();

  if (bridge?.openTextFile) {
    const res = await bridge.openTextFile({
      title: 'Wczytaj projekt StolarzCAD (.json)',
      filters: [{ name: 'Projekt StolarzCAD (.json)', extensions: ['json'] }],
    });
    if (res.canceled) return {};
    const raw = res.content ?? res.text ?? '';
    return parseAndValidateProjectJson(raw);
  }

  // Browser file input fallback
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json';
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) {
        resolve({});
        return;
      }
      const raw = await file.text();
      resolve(parseAndValidateProjectJson(raw));
    };
    input.click();
  });
}

function parseAndValidateProjectJson(raw: string): { project?: StolarzProject; error?: string } {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') {
      return { error: 'Plik JSON nie zawiera poprawnego obiektu projektu.' };
    }
    const obj = parsed as Record<string, unknown>;
    if (
      typeof obj.name !== 'string' ||
      typeof obj.roomWidthMm !== 'number' ||
      !Array.isArray(obj.modules) ||
      !obj.globalGaps ||
      !obj.globalJoinery
    ) {
      return {
        error: 'Nieprawidłowa struktura pliku projektu StolarzCAD (brak wymaganych pól wymiarowych lub listy modułów).',
      };
    }
    return { project: parsed as StolarzProject };
  } catch {
    return { error: 'Nie udało się odczytać pliku JSON — sprawdź, czy plik nie jest uszkodzony.' };
  }
}
