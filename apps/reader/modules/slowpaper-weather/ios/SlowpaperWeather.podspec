Pod::Spec.new do |s|
  s.name           = 'SlowpaperWeather'
  s.version        = '1.0.0'
  s.summary        = 'Asks Apple for the weather where the phone is, or in a town the reader chose (spec 021).'
  s.author         = 'Slowpaper'
  s.homepage       = 'https://github.com/denwz/masthead'
  s.license        = { :type => 'UNLICENSED' }
  s.platforms      = { :ios => '16.4' }
  s.source         = { :git => '' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.frameworks     = 'CoreLocation', 'WeatherKit'
  s.source_files   = '**/*.swift'
end
