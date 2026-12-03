import { useId } from "react";
import type { Job } from "../../../../packages/core/src/index";
import type { DesktopAsset } from "../api";
import { useTranslation } from "../i18n";
export const stateLabels: Record<string, string> = {
  pending: "待处理",
  running: "处理中",
  succeeded: "成功",
  failed: "失败",
  cancelled: "已取消",
  skipped: "已跳过",
};
export function AssetList({
  assets,
  fileTypes,
  excludedTypes,
  filterDisabled,
  onFileTypeChange,
  selected,
  onSelect,
  jobs,
}: {
  assets: DesktopAsset[];
  fileTypes: string[];
  excludedTypes: string[];
  filterDisabled: boolean;
  onFileTypeChange: (type: string, included: boolean) => void;
  selected?: string;
  onSelect: (id: string) => void;
  jobs: Job[];
}) {
  const { t } = useTranslation();
  const filterId = useId();
  const includedCount = fileTypes.filter((type) => !excludedTypes.includes(type)).length;
  return (
    <aside className="asset-panel">
      <div className="panel-heading">
        <h2>{t("资源")}</h2>
        <span className="numeric">{t("{count} items", { count: assets.length })}</span>
      </div>
      {fileTypes.length > 0 && (
        <div className="asset-type-filter">
          <button
            className="asset-type-filter-button"
            popoverTarget={filterId}
            disabled={filterDisabled}
          >
            <span>{t("文件类型")}</span>
            <span className="asset-type-filter-count">
              {includedCount === fileTypes.length
                ? t("全部类型")
                : `${includedCount} / ${fileTypes.length}`}
              <span aria-hidden="true"> ▾</span>
            </span>
          </button>
          <div
            id={filterId}
            className="asset-type-filter-options"
            popover="auto"
            role="group"
            aria-label={t("文件类型")}
          >
            {fileTypes.map((type) => (
              <label key={type}>
                <input
                  type="checkbox"
                  checked={!excludedTypes.includes(type)}
                  disabled={filterDisabled}
                  onChange={(event) => onFileTypeChange(type, event.target.checked)}
                />
                {type || t("其他")}
              </label>
            ))}
          </div>
        </div>
      )}
      <div className="asset-list" role="listbox" aria-label={t("资源列表")}>
        {assets.map((a) => {
          const job = jobs.find((j) => j.assetId === a.id);
          return (
            <button
              key={a.id}
              role="option"
              aria-selected={selected === a.id}
              className={"asset-row " + (selected === a.id ? "selected" : "")}
              onClick={() => onSelect(a.id)}
              title={a.path}
            >
              <div className="thumbnail checker">
                {a.thumbnail ? (
                  <img src={a.thumbnail} alt="" />
                ) : (
                  <span>{a.container === "unsupported" ? "?" : "▧"}</span>
                )}
              </div>
              <div className="asset-copy">
                <strong>{a.name}</strong>
                <span className="numeric">
                  {a.width
                    ? `${a.width} × ${a.height}`
                    : a.container === "image" && a.localError
                      ? t("尺寸由服务端识别")
                      : a.encrypted
                        ? t("加密纹理")
                        : t("无法读取")}{" "}
                  ·{" "}
                  {a.codec ??
                    (a.container === "image"
                      ? t("图片")
                      : a.container.toUpperCase())}
                </span>
                <small
                  className={
                    job?.warning
                      ? "warning"
                      : (job?.state ?? (a.error ? "failed" : ""))
                  }
              title={t(job?.warning ?? job?.error ?? a.error ?? "")}
                >
                  {job
                      ? t(stateLabels[job.state]) +
                      (job.outputBytes !== undefined && job.inputBytes
                        ? ` · ${((job.outputBytes / job.inputBytes) * 100).toFixed(1)}% · ${job.outputBytes.toLocaleString()} B`
                        : "") +
                      (job.warning ? t(" · 备注未保存") : "")
                    : t(a.error ?? "待处理")}
                </small>
              </div>
            </button>
          );
        })}
      </div>
      <div className="asset-hint">
        {t("拖入文件或目录")}
        <br />
        PNG · JPEG · WebP · AVIF · JXL · HEIC · PKM · DDS · PVR
      </div>
    </aside>
  );
}
