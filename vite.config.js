import { defineConfig } from 'vite';

// 임시: 실제 휴대폰 측정(이슈 #17)이 끝나면 phone-check와 함께 지운다.
export default defineConfig({
  build: { rolldownOptions: { input: ['index.html', 'phone-check.html'] } },
});
