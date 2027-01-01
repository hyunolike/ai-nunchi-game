// 시험판만 따로 묶는다. 게임 빌드가 끝난 dist에 /lab/slam.html을 더한다.
export default { build: { rollupOptions: { input: 'lab/slam.html' }, outDir: 'dist', emptyOutDir: false }, publicDir: false }
