import { G1, BASE, RANGCARD } from './group1.js'; import { G2, RULE_LESSON } from './group2.js'; import { G3 } from './group3.js';
Object.assign(G1, { n: '第一組', file: '第一組-原因', patch: 'g1', pickTitle: '三秒選對', sameTitle: '同一件事，四種說法', same: [['비가 와서 늦었어요.', '因為下雨，所以遲到了。（平淡）'], ['비가 오니까 택시 타자.', '下雨了，我們坐的士吧。（提議）'], ['우산을 찾느라고 늦었어요.', '忙着找傘，所以遲到了。（顧着做某事）'], ['비가 오는 바람에 늦었어요.', '突然下雨，結果遲到了。（控制不了）']] });
G1.compare.title = '四個「因為」怎樣分？'; G2.patch = 'contract'; G3.patch = 'rang';
export const GROUPS = [G1, G2, G3]; export { BASE, RANGCARD, RULE_LESSON };
export const LESSONS = GROUPS.flatMap((g) => g.items.map((i) => ({ ...i, group: g })));
export const groupOf = (id) => GROUPS.find((g) => g.items.some((i) => i.id === id));
