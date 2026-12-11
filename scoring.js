/* NAZATIAN — স্বচ্ছ স্কোরিং: ক=১০০, খ=৭৫, গ=৪০, ঘ=০। "প্রযোজ্য নয়" (৪) হিসাবের বাইরে। */
import { QUESTIONS, CATEGORIES } from './questions.js';

export const POINTS = [100, 75, 40, 0];
export const NA = 4;

export const LABELS = [
  { min: 90, bn: 'একদম খাঁটি নাজাতিয়ান!', tag: 'নিয়ম মেনে চলাই আমার স্টাইল!',
    desc: 'নিয়ম আপনাকে খোঁজে না, আপনিই নিয়মকে খুঁজে নেন! আপনাকে দেখে ঘণ্টাও বোধহয় সময়মতো বাজে।' },
  { min: 80, bn: 'নাজাতিয়ান রক্তে মিশে আছে!', tag: 'রক্তে আছে নাজাতিয়ান!',
    desc: 'নিয়ম মানা আপনার অভ্যাসে পরিণত হয়েছে। মাঝে মাঝে একটু এদিক-সেদিক হলেও আপনি আসলে ঠিক পথেই আছেন।' },
  { min: 70, bn: 'মোটামুটি আদর্শ নাজাতিয়ান!', tag: 'মোটামুটি নয়, প্রায় আদর্শ!',
    desc: 'বেশিরভাগ নিয়ম আপনি মানেন, আর বাকিগুলোর সঙ্গে সম্পর্কটা “জটিল” নয়, শুধু একটু ঢিলেঢালা।' },
  { min: 50, bn: 'নাজাতিয়ান হওয়ার চেষ্টা চলছে!', tag: 'চেষ্টা চলছে, থামছি না!',
    desc: 'নিয়ম আর আপনার মধ্যে ভাব-ভালোবাসা শুরু হয়েছে, শুধু বন্ধুত্বটা আরেকটু জমলেই হয়!' },
  { min: 30, bn: 'নিয়মের সঙ্গে দূরত্ব একটু বেশি!', tag: 'দূরত্ব কমানোর চেষ্টায় আছি!',
    desc: 'নিয়ম আপনাকে ডাকছে, আপনি একটু পিছিয়ে দাঁড়িয়ে আছেন। এক পা এগোলেই দূরত্ব অনেক কমে যাবে!' },
  { min: 0, bn: 'নাজাতিয়ান হওয়ার পথে নতুন যাত্রা!', tag: 'নতুন যাত্রা শুরু!',
    desc: 'প্রতিটি বড় যাত্রার শুরু থাকে। আপনার যাত্রা এখন শুরু—আগামীবার স্কোরটা নিশ্চয়ই চমকে দেবে!' }
];

export const labelFor = percent => LABELS.find(l => percent >= l.min);

/** answers: প্রশ্নের (মূল ক্রম) সূচি অনুযায়ী 0–3, 4 = প্রযোজ্য নয়, null = উত্তর নেই */
export function calculate(answers) {
  let total = 0, counted = 0;
  const sum = {}, cnt = {};
  QUESTIONS.forEach((q, i) => {
    const a = answers[i];
    if (a === null || a === undefined || a === NA) return;
    total += POINTS[a]; counted++;
    sum[q.cat] = (sum[q.cat] || 0) + POINTS[a]; cnt[q.cat] = (cnt[q.cat] || 0) + 1;
  });
  const percent = counted ? Math.round(total / counted) : 0;
  const categories = CATEGORIES.filter(c => cnt[c.id]).map(c => ({ id: c.id, name: c.name, score: Math.round(sum[c.id] / cnt[c.id]) }));
  const sorted = [...categories].sort((a, b) => b.score - a.score);
  return { percent, counted, categories, strongest: sorted[0] || null, weakest: sorted[sorted.length - 1] || null, label: labelFor(percent) };
}
