Pod::Spec.new do |s|
  s.name           = 'SlowpaperCookies'
  s.version        = '1.0.0'
  s.summary        = 'Refuses the cookies that publishers\' picture servers set (spec 005).'
  s.author         = 'Slowpaper'
  s.homepage       = 'https://github.com/denwz/masthead'
  s.license        = { :type => 'UNLICENSED' }
  s.platforms      = { :ios => '16.4' }
  s.source         = { :git => '' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.dependency 'SDWebImage', '~> 5.21'
  s.source_files   = '**/*.swift'
end
