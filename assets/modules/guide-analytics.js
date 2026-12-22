// Online guides must bypass older offline copies that lack startGuideAnalytics.
import {startGuideAnalytics} from "./site-analytics.js?guides=1";

startGuideAnalytics();
