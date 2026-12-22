import { useState } from "react";
import { useI18n } from "../i18n";
import { usePrograms } from "../programs";
import { useAppStore } from "../store";
import { sampleMazatrol } from "../nc/mazatrol/model";
import { download, programFile, readProgramFile } from "../backup";
export function ProgramLibrary({
  disabled,
  beforeChange,
}: {
  disabled: boolean;
  beforeChange: () => void;
}) {
  const { t } = useI18n();
  const library = usePrograms();
  const tools = useAppStore((s) => s.tools);
  const [name, setName] = useState("");
  const [kind, setKind] = useState<"eia" | "mazatrol">("mazatrol");
  const program = useAppStore((s) => s.program);
  const [fileError, setFileError] = useState(false);
  const active = library.documents.find((d) => d.id === library.activeId);
  return (
    <details className="program-library">
      <summary>{t.maz.library}</summary>
      <fieldset disabled={disabled}>
        <label>
          {t.maz.program}
          <select
            value={library.activeId ?? ""}
            onChange={(e) => {
              beforeChange();
              library.select(e.target.value || null);
            }}
          >
            <option value="">{t.maz.original}</option>
            {library.documents.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name} · {t.maz.formats[d.kind]}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t.maz.name}
          <input
            value={name}
            maxLength={80}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <label>
          {t.maz.format}
          <select
            value={kind}
            onChange={(e) => setKind(e.target.value as typeof kind)}
          >
            {Object.entries(t.maz.formats).map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <button
          disabled={!name.trim() || library.documents.length >= 100}
          onClick={() => {
            beforeChange();
            library.add(name, kind);
            setName("");
          }}
        >
          {t.maz.create}
        </button>
        <button
          disabled={library.documents.length >= 100}
          onClick={() => {
            beforeChange();
            library.add(t.maz.sample, "mazatrol", sampleMazatrol(tools));
          }}
        >
          {t.maz.loadSample}
        </button>
        <button
          onClick={() => {
            // The original EIA program (no list entry) saves as a plain .nc file too.
            const file = programFile(active ?? { id: "original", name: t.maz.original, kind: "eia", source: program });
            download(file.name, file.text, file.type);
          }}
        >
          {t.maz.saveFile}
        </button>
        <label className="file-button">
          {t.maz.openFile}
          <input
            type="file"
            accept=".nc,.txt,.eia,.tap,.gcode,.json,text/plain,application/json"
            disabled={library.documents.length >= 100}
            onChange={async (event) => {
              const file = event.currentTarget.files?.[0];
              event.currentTarget.value = "";
              setFileError(false);
              if (!file) return;
              try {
                if (file.size > 400_000) throw new Error("invalidProgram");
                const read = readProgramFile(file.name, await file.text());
                beforeChange();
                if (read.kind === "eia") library.add(read.name, "eia", undefined, read.source);
                else library.add(read.name, "mazatrol", read.data);
              } catch {
                setFileError(true);
              }
            }}
          />
        </label>
      </fieldset>
      <p className="hint">{t.maz.fileHint}</p>
      {fileError && <p role="alert">{t.maz.openError}</p>}
    </details>
  );
}
