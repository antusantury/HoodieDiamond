import { Request, Response, NextFunction } from 'express';

export interface MobileDeviceInfo {
  isMobile: boolean;
  isTablet: boolean;
  platform: 'ios' | 'android' | 'windows' | 'other';
  userAgent: string;
  screenSize?: {
    width: number;
    height: number;
  };
}

declare global {
  namespace Express {
    interface Request {
      mobile?: MobileDeviceInfo;
    }
  }
}

export const mobileDetection = (req: Request, res: Response, next: NextFunction) => {
  const userAgent = req.get('User-Agent') || '';
  const accept = req.get('Accept') || '';

  // Check for mobile devices
  const mobileRegex = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i;
  const tabletRegex = /iPad|Android(?=.*\bMobile\b)|Windows(?=.*\bPhone\b)/i;

  const isMobile = mobileRegex.test(userAgent) && !tabletRegex.test(userAgent);
  const isTablet = tabletRegex.test(userAgent);

  // Detect platform
  let platform: MobileDeviceInfo['platform'] = 'other';
  if (userAgent.includes('iPhone') || userAgent.includes('iPad') || userAgent.includes('iPod')) {
    platform = 'ios';
  } else if (userAgent.includes('Android')) {
    platform = 'android';
  } else if (userAgent.includes('Windows Phone')) {
    platform = 'windows';
  }

  // Get screen size from headers (if provided by client)
  let screenSize: MobileDeviceInfo['screenSize'];
  const viewportWidth = req.get('Viewport-Width');
  const viewportHeight = req.get('Viewport-Height');

  if (viewportWidth && viewportHeight) {
    screenSize = {
      width: parseInt(viewportWidth),
      height: parseInt(viewportHeight)
    };
  }

  req.mobile = {
    isMobile,
    isTablet,
    platform,
    userAgent,
    screenSize
  };

  next();
};

export const requireMobile = (req: Request, res: Response, next: NextFunction) => {
  if (!req.mobile?.isMobile && !req.mobile?.isTablet) {
    return res.status(400).json({
      error: 'This endpoint requires a mobile device'
    });
  }
  next();
};

export const mobileOptimization = (req: Request, res: Response, next: NextFunction) => {
  if (req.mobile?.isMobile || req.mobile?.isTablet) {
    // Set mobile-specific headers
    res.set({
      'X-Mobile-Optimized': 'true',
      'X-Platform': req.mobile.platform,
      'Cache-Control': 'private, max-age=300' // Shorter cache for mobile
    });

    // Add mobile-specific response data
    res.locals.isMobile = true;
    res.locals.platform = req.mobile.platform;
  }

  next();
};