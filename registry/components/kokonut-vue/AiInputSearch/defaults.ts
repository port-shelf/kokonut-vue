import type { SearchSource, SearchTool } from '.'
import { Braces, Globe, ImageIcon, Lightbulb, Telescope } from '@lucide/vue'

export const DEFAULT_TOOLS: SearchTool[] = [
  {
    id: 'browse',
    label: 'Browse sources',
    hint: 'Answers with links you can check',
    icon: Globe,
    color: '#0ea5e9',
    activity: 'Searching the web',
    placeholder: 'Look something up',
    readsSources: true,
  },
  {
    id: 'investigate',
    label: 'Investigate',
    hint: 'Reads widely, takes a few minutes',
    icon: Telescope,
    color: '#8b5cf6',
    activity: 'Investigating',
    placeholder: 'What should I dig into?',
    readsSources: true,
    limit: 3,
  },
  {
    id: 'visual',
    label: 'Draft a visual',
    hint: 'Diagrams, mockups and covers',
    icon: ImageIcon,
    color: '#f97316',
    activity: 'Sketching the visual',
    placeholder: 'Describe what to draw',
  },
  {
    id: 'code',
    label: 'Run some code',
    hint: 'Works the numbers in a sandbox',
    icon: Braces,
    color: '#10b981',
    activity: 'Running the code',
    placeholder: 'What should the code work out?',
  },
  {
    id: 'reason',
    label: 'Reason it through',
    hint: 'Slower, more careful answers',
    icon: Lightbulb,
    color: '#f43f5e',
    activity: 'Thinking it over',
    placeholder: 'Ask something hard',
  },
]

export const DEFAULT_MODELS = ['Opus 5.5', 'Sonnet 5.5', 'Haiku 5.5']

export const DEMO_SOURCES: SearchSource[] = [
  {
    domain: 'developer.mozilla.org',
    title: '429 Too Many Requests',
    color: '#18181b',
  },
  {
    domain: 'cloudflare.com',
    title: 'What is rate limiting?',
    color: '#f38020',
  },
  {
    domain: 'github.com',
    title: 'upstash/ratelimit: serverless rate limiting',
    color: '#24292f',
  },
  { domain: 'vercel.com', title: 'Rate limiting at the edge', color: '#000' },
  {
    domain: 'stripe.com',
    title: 'Scaling your API with rate limiters',
    color: '#635bff',
  },
  {
    domain: 'redis.io',
    title: 'Rate limiting with sorted sets',
    color: '#dc382d',
  },
  {
    domain: 'ietf.org',
    title: 'RateLimit header fields for HTTP',
    color: '#4b5563',
  },
  {
    domain: 'stackoverflow.com',
    title: 'Token bucket vs sliding window',
    color: '#f48024',
  },
  {
    domain: 'aws.amazon.com',
    title: 'Throttling requests in API Gateway',
    color: '#232f3e',
  },
  {
    domain: 'nginx.org',
    title: 'Module ngx_http_limit_req_module',
    color: '#009639',
  },
  {
    domain: 'arxiv.org',
    title: 'Fair queuing for multi-tenant APIs',
    color: '#b31b1b',
  },
  { domain: 'martinfowler.com', title: 'Circuit breaker', color: '#2d7fb8' },
]
