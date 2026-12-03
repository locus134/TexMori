import { test, expect, _electron as electron } from "@playwright/test";
import path from "node:path";
import sharp from "sharp";
import {
  mkdtemp,
  readFile,
  rm,
  realpath,
  writeFile,
  mkdir,
  copyFile,
} from "node:fs/promises";
import { runProcess } from "../../packages/engine/src/process-runner";
import os from "node:os";
import { firstWindowInChinese } from "./language";
let preferenceBackup: { file: string; data: Buffer | undefined } | undefined;
const launchApp = async () => {
  const application = await electron.launch(
    process.env.TEXMORI_PACKAGED_PATH
      ? {
          executablePath: process.env.TEXMORI_PACKAGED_PATH,
          args: [],
          cwd: process.cwd(),
        }
      : { args: ["."], cwd: process.cwd() },
  );
  if (!preferenceBackup) {
    const directory = await application.evaluate(({ app }) =>
      app.getPath("userData"),
    );
    const file = path.join(directory, "preferences.json");
    preferenceBackup = {
      file,
      data: await readFile(file).catch(() => undefined),
    };
  }
  return application;
};
test.afterEach(async () => {
  if (preferenceBackup) {
    if (preferenceBackup.data)
      await writeFile(preferenceBackup.file, preferenceBackup.data);
    else await rm(preferenceBackup.file, { force: true });
    preferenceBackup = undefined;
  }
});
test("filters imported file types and overwrites ASTC from the selected source images", async () => {
  const directory = await mkdtemp(
    path.join(await realpath(os.tmpdir()), "texmori-file-types-"),
  );
  const png = path.join(directory, "icon.png");
  const jpg = path.join(directory, "photo.JPG");
  const astc = path.join(directory, "icon.astc");
  const application = await launchApp();
  try {
    await copyFile(path.join(process.cwd(), "tests/fixtures/generated/rgba.png"), png);
    const originalPng = await readFile(png);
    const page = await firstWindowInChinese(application);
    await application.evaluate(({ dialog }, input) => {
      dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [input] });
    }, directory);

    const importDirectory = page.getByRole("button", { name: "导入目录" });
    const start = page.getByRole("button", { name: "开始批处理" });
    const confirm = page.getByRole("button", { name: "确认并开始" });
    await importDirectory.click();
    await page.getByLabel("编码格式").selectOption("astc_4x4");
    await page.getByLabel("输出容器").selectOption("astc");
    await start.click();
    await confirm.click();
    await expect(page.getByText("批处理完成", { exact: true })).toBeVisible();
    const originalAstc = await readFile(astc);
    expect(originalAstc[4]).toBe(4);

    await sharp(png).removeAlpha().jpeg().toFile(jpg);
    const originalJpg = await readFile(jpg);
    await page.getByRole("button", { name: "清空", exact: true }).click();
    await importDirectory.click();
    const list = page.getByRole("listbox", { name: "资源列表" });
    await expect(list.getByRole("option")).toHaveCount(3);
    await list.getByRole("option", { name: /icon\.astc/ }).click();

    const filter = page.getByRole("button", { name: /^文件类型/ });
    await filter.click();
    const astcType = page.getByRole("checkbox", { name: "ASTC", exact: true });
    const jpgType = page.getByRole("checkbox", { name: "JPG", exact: true });
    const pngType = page.getByRole("checkbox", { name: "PNG", exact: true });
    await expect(astcType).toBeChecked();
    await expect(jpgType).toBeChecked();
    await expect(pngType).toBeChecked();
    await astcType.uncheck();
    await expect(list.getByRole("option")).toHaveCount(2);
    await expect(page.getByRole("heading", { name: /^(icon\.png|photo\.JPG)$/ })).toBeVisible();
    await jpgType.uncheck();
    await pngType.uncheck();
    await expect(list.getByRole("option")).toHaveCount(0);
    await expect(start).toBeDisabled();
    await jpgType.check();
    await pngType.check();
    await page.keyboard.press("Escape");
    await expect(astcType).toBeHidden();

    await page.getByLabel("编码格式").selectOption("astc_6x6");
    await page.getByLabel("目标已存在").selectOption("overwrite");
    await start.click();
    const plan = page.getByRole("dialog").locator(".plan-row");
    await expect(plan).toHaveCount(2);
    await expect(plan.filter({ hasText: "icon.png" })).toContainText("目标已存在");
    await expect(plan.filter({ hasText: "photo.JPG" })).toBeVisible();
    await confirm.click();
    await expect(page.getByText("2 / 2 files", { exact: true })).toBeVisible();
    await expect(page.getByText("批处理完成", { exact: true })).toBeVisible();
    expect((await readFile(astc))[4]).toBe(6);
    expect((await readFile(path.join(directory, "photo.astc")))[4]).toBe(6);
    expect(await readFile(png)).toEqual(originalPng);
    expect(await readFile(jpg)).toEqual(originalJpg);
  } finally {
    await application.close();
    await rm(directory, { recursive: true, force: true });
  }
});
test("imports, previews actual ETC output, batches to a chosen folder and switches valid parameters", async () => {
  const output = await mkdtemp(
    path.join(await realpath(os.tmpdir()), "texmori-desktop-"),
  );
  const application = await launchApp();
  try {
    const page = await firstWindowInChinese(application);
    await expect(page.getByText("纹理工作台", { exact: true })).toBeVisible();
    await application.evaluate(
      async ({ dialog }, input) => {
        dialog.showOpenDialog = async () => ({
          canceled: false,
          filePaths: [input],
        });
      },
      path.join(process.cwd(), "tests/fixtures/generated/rgba.png"),
    );
    await page.getByRole("button", { name: "导入图片" }).click();
    await expect(
      page.getByRole("heading", { name: "rgba.png", exact: true }),
    ).toBeVisible();
    await expect(page.getByText("预览已更新", { exact: true })).toBeVisible({
      timeout: 30000,
    });
    await expect(page.getByRole("img", { name: "编码结果" })).toBeVisible();
    const multiply = page.getByRole("checkbox", {
      name: "预乘 alpha",
      exact: true,
    });
    await expect(multiply).not.toBeChecked();
    await multiply.check();
    await expect(multiply).toBeChecked();
    await page.getByRole("button", { name: "100%", exact: true }).click();
    const pixels = await page
      .getByRole("img", { name: "编码结果" })
      .evaluate((image) => ({
        width: image.getBoundingClientRect().width,
        dpr: window.devicePixelRatio,
      }));
    expect(pixels.width * pixels.dpr).toBeCloseTo(32, 1);
    await page.getByRole("button", { name: "适应窗口", exact: true }).click();
    await page.getByLabel("编码格式").selectOption("bc7");
    await expect(page.getByLabel("输出容器")).toHaveValue("dds");
    await expect(page.getByLabel("抖动")).toHaveCount(0);
    await page.getByLabel("编码格式").selectOption("etc1");
    await expect(page.getByLabel("Mipmap")).toBeDisabled();
    await page.getByLabel("输出位置").selectOption("directory");
    await application.evaluate(async ({ dialog }, directory) => {
      dialog.showOpenDialog = async () => ({
        canceled: false,
        filePaths: [directory],
      });
    }, output);
    await page.getByRole("button", { name: "选择输出目录" }).click();
    await page.getByRole("button", { name: "开始批处理" }).click();
    await page.getByRole("button", { name: "确认并开始" }).click();
    await expect(page.getByText("批处理完成", { exact: true })).toBeVisible({
      timeout: 30000,
    });
    await expect(page.getByText("预览已更新", { exact: true })).toBeVisible({
      timeout: 30000,
    });
    expect(
      (await readFile(path.join(output, "rgba.pkm"))).subarray(0, 6).toString(),
    ).toBe("PKM 10");
    expect(
      (
        await runProcess("/usr/bin/xattr", [
          "-p",
          "com.texmori.codec",
          path.join(output, "rgba.pkm"),
        ])
      ).stdout.trim(),
    ).toBe("etc1");
    await page.screenshot({ path: "build/workbench.png" });
    await page.setViewportSize({ width: 840, height: 680 });
    await page.screenshot({ path: "build/workbench-narrow.png" });
  } finally {
    await application.close();
    await rm(output, { recursive: true, force: true });
  }
});
test("remembers import/export folders separately across restart and edits output above the picker button", async () => {
  const directory = await mkdtemp(
    path.join(await realpath(os.tmpdir()), "texmori-paths-desktop-"),
  );
  const input = path.join(directory, "导入 图片"),
    output = path.join(directory, "导出 纹理");
  await mkdir(input);
  await mkdir(output);
  await copyFile(
    path.join(process.cwd(), "tests/fixtures/generated/rgba.png"),
    path.join(input, "rgba.png"),
  );
  let application = await launchApp();
  try {
    let page = await firstWindowInChinese(application);
    await expect(page.getByText("纹理工作台", { exact: true })).toBeVisible();
    await application.evaluate(
      ({ dialog }, file) => {
        dialog.showOpenDialog = async () => ({
          canceled: false,
          filePaths: [file],
        });
      },
      path.join(input, "rgba.png"),
    );
    await page.getByRole("button", { name: "导入图片" }).click();
    await page.getByLabel("输出位置").selectOption("directory");
    const field = page.getByRole("textbox", { name: "导出目录路径" });
    await field.fill(output);
    await field.press("Tab");
    await expect
      .poll(() => page.evaluate(() => window.texmori.paths()))
      .toEqual({ importDirectory: input, outputDirectory: output });
    const fieldBox = await field.boundingBox(),
      buttonBox = await page
        .getByRole("button", { name: "选择输出目录" })
        .boundingBox();
    expect(fieldBox!.y).toBeLessThan(buttonBox!.y);
    await field.fill("relative path");
    await page.getByRole("button", { name: "开始批处理" }).click();
    await expect(page.getByRole("alert")).toContainText("完整");
    await expect(page.getByRole("dialog")).not.toBeVisible();
    const editedOutput = path.join(directory, "新建导出", "child");
    await application.evaluate((_electron, target) => {
      const fileSystem = process.getBuiltinModule("fs/promises")!,
        original = fileSystem.stat;
      fileSystem.stat = (async (...args: Parameters<typeof original>) => {
        if (String(args[0]).startsWith(target))
          await new Promise((resolve) => setTimeout(resolve, 150));
        return original(...args);
      }) as typeof original;
    }, editedOutput);
    await field.fill(editedOutput);
    await page.getByRole("button", { name: "开始批处理" }).click();
    await expect(
      page.getByRole("dialog").locator(".plan-row .path"),
    ).toHaveAttribute("title", path.join(editedOutput, "rgba.pkm"));
    await page.getByRole("button", { name: "确认并开始" }).click();
    await expect(page.getByText("批处理完成", { exact: true })).toBeVisible();
    expect(
      (await readFile(path.join(editedOutput, "rgba.pkm")))
        .subarray(0, 6)
        .toString(),
    ).toBe("PKM 20");
    await application.close();
    application = await launchApp();
    page = await firstWindowInChinese(application);
    await expect(page.getByText("纹理工作台", { exact: true })).toBeVisible();
    await page.getByLabel("输出位置").selectOption("directory");
    await expect(
      page.getByRole("textbox", { name: "导出目录路径" }),
    ).toHaveValue(editedOutput);
    await application.evaluate(({ dialog }) => {
      dialog.showOpenDialog = async (...args: unknown[]) => ({
        canceled: false,
        filePaths: [(args.at(-1) as { defaultPath: string }).defaultPath],
      });
    });
    const restored = await page.evaluate(async () => ({
      assets: await window.texmori.importFiles(true),
      output: await window.texmori.selectOutput(),
    }));
    expect(restored.assets[0].path).toBe(path.join(input, "rgba.png"));
    expect(restored.output).toBe(editedOutput);
  } finally {
    await application.close();
    await rm(directory, { recursive: true, force: true });
  }
});
test("encrypts real PVRTC CCZ, imports it with a session key, decodes and rewraps it", async () => {
  const output = await mkdtemp(
    path.join(await realpath(os.tmpdir()), "texmori-ccz-desktop-"),
  );
  const application = await launchApp();
  try {
    const page = await firstWindowInChinese(application);
    await expect(page.getByText("纹理工作台", { exact: true })).toBeVisible();
    await application.evaluate(
      async ({ dialog }, input) => {
        dialog.showOpenDialog = async () => ({
          canceled: false,
          filePaths: [input],
        });
      },
      path.join(process.cwd(), "tests/fixtures/generated/rgba.png"),
    );
    const input = await page.evaluate(async () => {
      const assets = await window.texmori.importFiles();
      return assets[0].id;
    });
    await application.evaluate(async ({ dialog }, directory) => {
      dialog.showOpenDialog = async () => ({
        canceled: false,
        filePaths: [directory],
      });
    }, output);
    await page.evaluate(() => window.texmori.selectOutput());
    await page.evaluate(async (id) => {
      const ref = await window.texmori.setKey(
        "123456789abcdef013579bdf2468ace0",
      );
      const plan = await window.texmori.plan([id], {
        operation: "encode",
        codec: "pvrtc1_rgba_4",
        container: "ccz",
        options: { quality: "PVRTCFASTEST" },
        sizeMode: "keep",
        colorSpace: "srgb",
        cczLevel: 6,
        encrypt: true,
        outputKeyRef: ref,
        output: { mode: "directory", conflict: "overwrite" },
      });
      await new Promise<void>((resolve, reject) => {
        const stop = window.texmori.onJobs(({ jobs, running }) => {
          if (!running) {
            stop();
            jobs.some((j) => j.state === "failed")
              ? reject(Error(jobs[0].error))
              : resolve();
          }
        });
        window.texmori.start(plan.id).catch(reject);
      });
    }, input);
    const ccz = path.join(output, "rgba.pvr.ccz");
    expect((await readFile(ccz)).subarray(0, 4).toString()).toBe("CCZp");
    await application.evaluate(async ({ dialog }, file) => {
      dialog.showOpenDialog = async () => ({
        canceled: false,
        filePaths: [file],
      });
    }, ccz);
    await page.evaluate(async () => {
      const assets = await window.texmori.importFiles(),
        asset = assets.find((a) => a.container === "ccz")!,
        ref = await window.texmori.setKey("123456789abcdef013579bdf2468ace0");
      const unlocked = await window.texmori.refresh(asset.id, ref);
      if (unlocked.width !== 32) throw Error("Wrong decrypted dimensions");
      for (const operation of ["decode", "rewrap"] as const) {
        const plan = await window.texmori.plan([asset.id], {
          operation,
          container: operation === "decode" ? "png" : "pvr",
          options: {},
          sizeMode: "keep",
          colorSpace: "srgb",
          cczLevel: 6,
          encrypt: false,
          inputKeyRef: ref,
          output: { mode: "directory", conflict: "overwrite" },
        });
        await new Promise<void>((resolve, reject) => {
          const stop = window.texmori.onJobs(({ jobs, running }) => {
            if (!running) {
              stop();
              jobs.some((j) => j.state === "failed")
                ? reject(Error(jobs[0].error))
                : resolve();
            }
          });
          window.texmori.start(plan.id).catch(reject);
        });
      }
    });
    expect(
      (await readFile(path.join(output, "rgba.png")))
        .subarray(0, 8)
        .toString("hex"),
    ).toBe("89504e470d0a1a0a");
    expect(
      (await readFile(path.join(output, "rgba.pvr"))).readUInt32LE(0),
    ).toBe(0x03525650);
    expect(
      await page.evaluate(() => ({
        node: typeof (window as unknown as { require?: unknown }).require,
        bridge: typeof window.texmori.preview,
      })),
    ).toEqual({ node: "undefined", bridge: "function" });
  } finally {
    await application.close();
    await rm(output, { recursive: true, force: true });
  }
});

test("expands to POT with nine canvas anchors and exports the visible canvas dimensions", async()=>{
 const output=await mkdtemp(path.join(await realpath(os.tmpdir()),"texmori-pot-ui-"));
 const application=await launchApp();
 try{
  const page=await firstWindowInChinese(application);
  await application.evaluate(async({dialog},input)=>{dialog.showOpenDialog=async()=>({canceled:false,filePaths:[input]});},path.join(process.cwd(),"tests/fixtures/generated/odd.png"));
  await page.getByRole("button",{name:"导入图片"}).click();
  await expect(page.getByRole("heading",{name:"odd.png",exact:true})).toBeVisible();
  await page.getByLabel("尺寸处理",{exact:true}).selectOption("pad-pot");
  await expect(page.getByRole("radio",{name:"居中",exact:true})).toBeChecked();
  for(const name of ["左上","上中","右上","左中","居中","右中","左下","下中","右下"]){
   const radio=page.getByRole("radio",{name,exact:true});await radio.check();await expect(radio).toBeChecked();
  }
  await expect(page.getByText("预览已更新",{exact:true})).toBeVisible({timeout:30000});
  await page.getByLabel("输出位置").selectOption("directory");
  await application.evaluate(async({dialog},directory)=>{dialog.showOpenDialog=async()=>({canceled:false,filePaths:[directory]});},output);
  await page.getByRole("button",{name:"选择输出目录"}).click();
  await expect(page.getByText("预览已更新",{exact:true})).toBeVisible({timeout:30000});
  await page.screenshot({path:"build/pot-anchor-workbench.png"});
  await page.getByRole("button",{name:"开始批处理"}).click();
  await page.getByRole("button",{name:"确认并开始"}).click();
  await expect(page.getByText("批处理完成",{exact:true})).toBeVisible({timeout:30000});
  const file=await readFile(path.join(output,"odd.pkm"));
  expect(file.readUInt16BE(12)).toBe(16);expect(file.readUInt16BE(14)).toBe(16);
 }finally{await application.close();await rm(output,{recursive:true,force:true});}
});

test("groups formats alphabetically with separators and previews ASTC", async () => {
  const application = await launchApp();
  try {
    const page = await firstWindowInChinese(application);
    const select = page.getByLabel("编码格式", {exact:true});
    await expect(select.locator("option")).toHaveCount(30);
    await expect(select.locator("hr")).toHaveCount(4);
    const families = await select.locator("option").evaluateAll(nodes => [...new Set(nodes.map(n => n.textContent!.match(/^[A-Z]+/)![0]))]);
    expect(families).toEqual(["ASTC","BC","EAC","ETC","PVRTC"]);
    await select.selectOption("astc_6x6");
    await expect(page.getByLabel("质量",{exact:true})).toHaveValue("ASTCMEDIUM");
    await page.getByLabel("质量",{exact:true}).selectOption("ASTCVERYFAST");
    await application.evaluate(async ({dialog}, input) => { dialog.showOpenDialog = async () => ({canceled:false,filePaths:[input]}); }, path.join(process.cwd(),"tests/fixtures/generated/odd.png"));
    await page.getByRole("button",{name:"导入图片"}).click();
    await expect(page.getByText("预览已更新",{exact:true})).toBeVisible({timeout:30000});
    await expect(page.getByRole("img",{name:"编码结果"})).toBeVisible();
    await page.screenshot({path:"build/astc-workbench.png"});
    await select.selectOption("pvrtc1_rgba_4");
    await expect(page.getByLabel("质量",{exact:true})).toHaveValue("PVRTCNORMAL");
    await select.selectOption("astc_6x6");
    await expect(page.getByLabel("质量",{exact:true})).toHaveValue("ASTCVERYFAST");
  } finally { await application.close(); }
});

test("refreshes compatible containers and shows extensions and bpp", async () => {
 const app=await launchApp();
 try {
  const page=await firstWindowInChinese(app),codec=page.getByLabel("编码格式",{exact:true}),container=page.getByLabel("输出容器",{exact:true});
  await codec.selectOption("astc_6x6");
  await expect(codec.locator("option:checked")).toHaveText("ASTC 6×6 RGBA (3.56bpp)");
  await expect(container.locator("option")).toHaveText(["PVR (.pvr)","PVR.CCZ (.pvr.ccz)","KTX (.ktx)","KTX2 (.ktx2)","ASTC (.astc)"]);
  await page.getByLabel("Mipmap",{exact:false}).check();
  await container.selectOption("astc");
  await expect(page.getByLabel("Mipmap",{exact:false})).toBeDisabled();
  await expect(page.getByLabel("Mipmap",{exact:false})).not.toBeChecked();
  await container.selectOption("ktx2");
  await codec.selectOption("bc1");
  await expect(container).toHaveValue("ktx2");
  await expect(codec.locator("option:checked")).toHaveText("BC1 RGB (4bpp)");
  await expect(container.locator('option[value="astc"]')).toHaveCount(0);
  await codec.selectOption("etc1");
  await expect(container).toHaveValue("pkm");
  await expect(container.locator('option[value="ktx2"]')).toHaveCount(0);
 } finally {await app.close();}
});

test("retains alpha premultiplication and removes the transparent RGB controls", async () => {
  const app = await launchApp();
  try {
    const page = await firstWindowInChinese(app);
    const premultiply = page.getByRole("checkbox", { name: "预乘 alpha", exact: true });
    await expect(premultiply).toBeVisible();
    await expect(page.getByRole("checkbox", { name: "清理透明像素 RGB", exact: true })).toHaveCount(0);
    await expect(page.getByRole("spinbutton", { name: "Alpha 阈值", exact: true })).toHaveCount(0);
    await expect(premultiply).not.toBeChecked();
    await premultiply.check();
    await expect(premultiply).toBeChecked();
  } finally {
    await app.close();
  }
});
