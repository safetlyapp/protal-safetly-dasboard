import Faq from '@/components/home/Faq';
import Features from '@/components/home/Features';
import Hero from '@/components/home/Hero';
import HowToInstall from '@/components/home/HowToInstall';
import Pricing from '@/components/home/Pricing';
import Reviews from '@/components/home/Reviews';
import { fetchBackendJson } from '@/lib/backend-api';

export const dynamic = 'force-dynamic';

type PricingPlan = {
  id: string;
  planId: string;
  name: string;
  price: string;
  per: string;
  billedNote: string;
  strikeNote: string | null;
  cta: string;
  accentColor: string;
  isPopular: boolean;
  features: string[];
};

type ReviewItem = {
  quote: string;
  name: string;
  reviewDate: string;
  initials: string;
};

type PricingResponse = {
  plans?: PricingPlan[];
  pricing?: PricingPlan[];
};

type ReviewsResponse = {
  reviews: ReviewItem[];
};

type FaqItem = {
  q: string;
  a: string;
};

type FaqCategory = {
  title: string;
  items: FaqItem[];
};

type FaqCategoriesResponse = {
  categories: {
    id: string;
    title: string;
    displayOrder: number;
    isPublished: boolean;
  }[];
};

type FaqItemsResponse = {
  items: {
    id: string;
    categoryId: string;
    question: string;
    answer: string;
    displayOrder: number;
    isPublished: boolean;
  }[];
};

type SeoResponse = {
  settings?: {
    tutorialVideoUrl?: string | null;
  };
  seo?: Array<{
    tutorialVideoUrl?: string | null;
  }>;
};

export default async function HomePage() {
  const [
    pricingResponse,
    reviewsResponse,
    categoriesResponse,
    itemsResponse,
    seoResponse,
  ] = await Promise.all([
      fetchBackendJson<PricingResponse>('/api/pricing'),
      fetchBackendJson<ReviewsResponse>('/api/reviews'),
      fetchBackendJson<FaqCategoriesResponse>('/api/faq/categories'),
      fetchBackendJson<FaqItemsResponse>('/api/faq/items'),
      fetchBackendJson<SeoResponse>('/api/seo'),
    ]);

  const categoriesById = new Map<string, FaqCategory>();
  for (const category of categoriesResponse.categories) {
    categoriesById.set(category.id, { title: category.title, items: [] });
  }

  for (const item of itemsResponse.items) {
    const category = categoriesById.get(item.categoryId);
    if (!category) continue;
    category.items.push({ q: item.question, a: item.answer });
  }

  const faqItems = categoriesResponse.categories
    .flatMap((category) => categoriesById.get(category.id)?.items ?? [])
    .slice(0, 6);
  const plans = pricingResponse.plans ?? pricingResponse.pricing ?? [];
  const tutorialVideoUrl = seoResponse.settings?.tutorialVideoUrl ?? seoResponse.seo?.[0]?.tutorialVideoUrl;

  return (
    <>
      <Hero />
      <Features />
      <HowToInstall tutorialVideoUrl={tutorialVideoUrl} />

      <Pricing plans={plans} />
      {reviewsResponse.reviews.length > 0 ? (
        <Reviews reviews={reviewsResponse.reviews} />
      ) : null}
      <Faq items={faqItems} />
    </>
  );
}
