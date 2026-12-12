import React from 'react';
import { ArrowLeft, Award, Flame, Heart, Leaf, MapPin } from 'lucide-react';
import type { StoreSettings } from '../types';
import './story-page.css';

interface StoryPageProps {
  settings: StoreSettings | null;
  onNavigate: (tab: string) => void;
}

const chapters = [
  {
    number: '01',
    title: 'البداية',
    text: 'من نابلس تبدأ الحكاية من مطبخ يعرف للكنافة أصلها ويصون طعمها الأصيل',
    image: '/media/menu-identity/istanbul-engraving.webp',
    alt: 'رسم تراثي لمدينة إسطنبول',
    imageClass: 'ks-chapter-city',
  },
  {
    number: '02',
    title: 'سر الجمر',
    text: 'على جمر الفحم الطبيعي تنضج الكنافة بحرارة متوازنة وقرمشة ذهبية',
    image: '/media/story-identity/chapters.webp',
    alt: 'كنافة ذهبية أمام فرن حجري مشتعل',
    imageClass: 'ks-asset-charcoal',
  },
  {
    number: '03',
    title: 'المكونات',
    text: 'جبنة نابلسية طازجة وفستق حلبي يضيف لكل صينية طعما غنيا ومتوازنا',
    image: '/media/story-identity/chapters.webp',
    alt: 'كنافة مزينة بالفستق الحلبي',
    imageClass: 'ks-asset-pistachios',
  },
  {
    number: '04',
    title: 'اللمسة الأخيرة',
    text: 'نقدمها ساخنة بقرمشة من الخارج وقلب غني لتكتمل الحكاية من أول لقمة',
    image: '/media/story-identity/chapters.webp',
    alt: 'كنافة نابلسية تقدم ساخنة',
    imageClass: 'ks-asset-cheese',
  },
];

const promises = [
  { icon: Flame, title: 'جمر طبيعي', text: 'حرارة هادئة تمنح الكنافة قرمشتها الذهبية' },
  { icon: Leaf, title: 'مكونات مختارة', text: 'نكهات شرقية أصيلة في كل صينية' },
  { icon: Heart, title: 'تحضير طازج', text: 'نجهز الكنافة لتصل ساخنة وشهية' },
  { icon: Award, title: 'نكهة كُومُر', text: 'حكاية تجمع الأصالة بلمسة كُومُر' },
];

const cleanCopy = (value: string) => value.replace(/[،؛,.!?؟:：—–-]+/g, ' ').replace(/\s+/g, ' ').trim();

export const StoryPage: React.FC<StoryPageProps> = ({ settings, onNavigate }) => {
  const story = !settings?.isStoryDraft && settings?.ourStory
    ? cleanCopy(settings.ourStory)
    : 'حكاية كنافة أصيلة تبدأ من جمر الفحم لتقدم قرمشة ذهبية وقلبا غنيا بالجبنة النابلسية الطازجة';

  return (
    <main className="ks-story" dir="rtl">
      <section className="ks-hero" aria-labelledby="ks-title">
        <img className="ks-hero-photo" src="/media/home-identity/story-ember.webp" alt="كنافة نابلسية أمام جمر الفرن الحجري" />
        <div className="ks-hero-copy">
          <p className="ks-eyebrow"><span /> KÖMÜR KÜNEFE <span /></p>
          <div className="ks-title-lockup">
            <Flame aria-hidden="true" />
            <h1 id="ks-title">حكاية الجمر</h1>
            <Flame aria-hidden="true" />
          </div>
          <p className="ks-english" lang="en">STORY OF THE EMBER</p>
          <p className="ks-subtitle">من شرارة الفحم إلى أول لقمة</p>
          <span className="ks-diamond" aria-hidden="true" />
          <p className="ks-story-intro">{story}</p>
          <div className="ks-location"><MapPin size={15} aria-hidden="true" /> رفيديا نابلس فلسطين</div>
        </div>
      </section>

      <section className="ks-journey ks-section" aria-labelledby="ks-journey-title">
        <div className="ks-section-heading">
          <span />
          <h2 id="ks-journey-title">رحلة الكنافة في كُومُر</h2>
          <span />
        </div>
        <div className="ks-chapters">
          {chapters.map((chapter) => (
            <article className="ks-chapter" key={chapter.number}>
              <div className={`ks-chapter-image ${chapter.imageClass}`}>
                <img src={chapter.image} alt={chapter.alt} loading="lazy" decoding="async" />
                <span className="ks-number">{chapter.number}</span>
              </div>
              <h3>{chapter.title}</h3>
              <p>{chapter.text}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="ks-craft" aria-labelledby="ks-craft-title">
        <img src="/media/home-identity/story-ember.webp" alt="تفاصيل الجمر وصينية الكنافة" loading="lazy" decoding="async" />
        <div className="ks-craft-copy">
          <p className="ks-craft-kicker"><Flame size={17} aria-hidden="true" /> سر الصنعة</p>
          <h2 id="ks-craft-title">فن الكنافة على الجمر</h2>
          <p>نعتني بحرارة الجمر حتى تتوازن قرمشة الكنافة مع طراوة قلبها وتظهر نكهة الجبنة النابلسية في كل لقمة</p>
        </div>
        <div className="ks-craft-mark" aria-hidden="true"><Flame /></div>
      </section>

      <section className="ks-promises ks-section" aria-labelledby="ks-promises-title">
        <div className="ks-section-heading">
          <span />
          <h2 id="ks-promises-title">قيمنا في كل طبق</h2>
          <span />
        </div>
        <div className="ks-promise-grid">
          {promises.map(({ icon: Icon, title, text }) => (
            <article className="ks-promise" key={title}>
              <Icon aria-hidden="true" />
              <h3>{title}</h3>
              <p>{text}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="ks-ending" aria-label="من إسطنبول إلى مائدتكم">
        <img className="ks-ending-city" src="/media/menu-identity/istanbul-engraving.webp" alt="معالم إسطنبول مرسومة بأسلوب تراثي" loading="lazy" />
        <div className="ks-ending-copy">
          <span className="ks-ending-mark" aria-hidden="true">❧</span>
          <p>من إسطنبول إلى مائدتكم</p>
          <strong>رحلة كنافة تجمع بين تراث عريق وحرفة متقنة</strong>
          <span className="ks-ending-mark" aria-hidden="true">❧</span>
        </div>
      </section>

      <div className="ks-bottom-cta">
        <span aria-hidden="true" />
        <button type="button" onClick={() => onNavigate('menu')}>اكتشف المنيو <ArrowLeft size={18} aria-hidden="true" /></button>
        <span aria-hidden="true" />
      </div>
    </main>
  );
};
