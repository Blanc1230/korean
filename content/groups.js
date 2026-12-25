import { G1, BASE, RANGCARD } from './group1.js'; import { G2, RULE_LESSON } from './group2.js'; import { G3 } from './group3.js'; import { G4 } from './group4.js'; import { G5 } from './group5.js'; import { G6 } from './group6.js'; import { G7 } from './group7.js';
Object.assign(G1, { n: '第一組', file: '第一組-原因', patch: 'g1', pickTitle: '三秒選對', sameTitle: '同一件事，四種說法', same: [['비가 와서 늦었어요.', '因為下雨，所以遲到了。（平淡）'], ['비가 오니까 택시 타자.', '下雨了，我們坐的士吧。（提議）'], ['우산을 찾느라고 늦었어요.', '忙着找傘，所以遲到了。（顧着做某事）'], ['비가 오는 바람에 늦었어요.', '突然下雨，結果遲到了。（控制不了）']] });
G1.compare.title = '四個「因為」怎樣分？'; G2.patch = 'contract'; G3.patch = 'rang';
export const GROUPS = [G1, G2, G3, G4, G5, G6, G7]; export { BASE, RANGCARD, RULE_LESSON };
export const LESSONS = GROUPS.flatMap((g) => g.items.map((i) => ({ ...i, group: g })));
// 拆解頁的小文法卡 → 對應哪一課的完整教學
export const CARD_LESSON = { aseo: 'aseo', nikka: 'nikka', neurago: 'neurago', baram: 'baram', rang: 'r-rang', go: 'r-and', geoya: 'p-geoya', ryeogohada: 'p-ryeogo', ryeogo: 'p-ryeogo', get: 'p-get', geotgatda: 'p-geot', dodoeda: 'a-dodo', myeondoeda: 'a-myeonan', yahada: 'a-yahada', lkka: 'a-lkka', gijeon: 't-jeon', nhu: 't-hu', ddae: 't-ttae', myeonseo: 't-myeonseo', jiman: 'd-jiman', neunde: 'd-neunde', ado: 'd-ado', myeon: 'd-myeon' };
export const groupOf = (id) => GROUPS.find((g) => g.items.some((i) => i.id === id));
