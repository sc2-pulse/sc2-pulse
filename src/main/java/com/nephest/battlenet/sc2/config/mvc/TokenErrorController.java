// Copyright (C) 2020-2026 Oleksandr Masniuk
// SPDX-License-Identifier: AGPL-3.0-or-later

package com.nephest.battlenet.sc2.config.mvc;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.nephest.battlenet.sc2.config.net.GlobalControllerAdvice;
import com.nephest.battlenet.sc2.web.controller.AppShellController;
import com.nephest.battlenet.sc2.web.service.frontend.AppPageService;
import com.nephest.battlenet.sc2.web.service.frontend.FrontendAccountDataService;
import jakarta.servlet.RequestDispatcher;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.util.List;
import java.util.Map;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.autoconfigure.web.ServerProperties;
import org.springframework.boot.autoconfigure.web.servlet.error.BasicErrorController;
import org.springframework.boot.autoconfigure.web.servlet.error.ErrorViewResolver;
import org.springframework.boot.web.servlet.error.ErrorAttributes;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.web.authentication.rememberme.CookieTheftException;
import org.springframework.stereotype.Controller;
import org.springframework.ui.ExtendedModelMap;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.servlet.ModelAndView;

/**
 * This error controller forwards to a proper error page when remember me token is invalidated
 * due to exception, and renders the React app shell's not-found page for
 * unknown HTML paths (frontend migration plan §11.4), it behaves like
 * {@link org.springframework.boot.autoconfigure.web.servlet.error.BasicErrorController}
 * otherwise. These exceptions can't be handled in
 * {@link org.springframework.security.web.AuthenticationEntryPoint} or
 * {@link org.springframework.web.bind.annotation.ExceptionHandler}, so it seems
 * this is the only place where it can be done.
 */
@Controller
public class TokenErrorController
extends BasicErrorController
{

    private final AppPageService appPageService;
    private final FrontendAccountDataService frontendAccountDataService;

    @Autowired
    public TokenErrorController
    (
        ErrorAttributes errorAttributes,
        ServerProperties serverProperties,
        List<ErrorViewResolver> errorViewResolvers,
        AppPageService appPageService,
        FrontendAccountDataService frontendAccountDataService
    )
    {
        super(errorAttributes, serverProperties.getError(), errorViewResolvers);
        this.appPageService = appPageService;
        this.frontendAccountDataService = frontendAccountDataService;
    }

    @RequestMapping
    @Override
    public ResponseEntity<Map<String,Object>> error(HttpServletRequest request)
    {
        return super.error(request);
    }

    @RequestMapping(produces="text/html")
    @Override
    public ModelAndView errorHtml(HttpServletRequest request, HttpServletResponse response)
    {
        Exception e = (Exception) request.getAttribute(RequestDispatcher.ERROR_EXCEPTION);
        if(e instanceof CookieTheftException
            || (e != null && e.getMessage() != null
                && e.getMessage().startsWith("No persistent token found")))
            return new ModelAndView("error/remember-me-invalid-token");

        if(getStatus(request) == HttpStatus.NOT_FOUND && !isApiRequest(request))
            return appNotFound(response);

        return super.errorHtml(request, response);
    }

    private static boolean isApiRequest(HttpServletRequest request)
    {
        Object uri = request.getAttribute(RequestDispatcher.ERROR_REQUEST_URI);
        return uri instanceof String path
            && path.startsWith
            (
                request.getContextPath() + GlobalControllerAdvice.API_PREFIX
            );
    }

    /**
     * The app shell with its not-found page: the app shows its not-found
     * view for the unknown path.
     */
    private ModelAndView appNotFound(HttpServletResponse response)
    {
        ExtendedModelMap model = new ExtendedModelMap();
        String view;
        try
        {
            view = AppShellController.render
            (
                appPageService.notFound(),
                model,
                response,
                frontendAccountDataService
            );
        }
        catch(JsonProcessingException e)
        {
            throw new IllegalStateException(e);
        }
        return new ModelAndView(view, model, HttpStatus.NOT_FOUND);
    }

}
